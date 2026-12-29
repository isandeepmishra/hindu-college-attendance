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
  deleteDoc,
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
  RefreshCw,
  Trash2,
  RotateCcw,
  ArrowLeft,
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
const PRINCIPAL_PIN = '1234'; // <-- Principal View ka 4-digit PIN
const OPERATOR_PIN = '0123';  // <-- Operator / Data Feeder ka 4-digit PIN (Login & Delete ke liye)

const DEFAULT_CASUAL_QUOTA = 12;

// --- Constants & Seed Data ---
const DEPARTMENTS = ['All', 'Teaching', 'Non-Teaching'];
const LEAVE_TYPES = [
  'Casual Leave',
  'Station Leave',
  'Half Day',
  'Medical Leave',
];
const ATTENDANCE_STATUSES = ['Present', 'On Leave', 'Absent', 'Half Day'];

const getTodayString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const generateRandomPin = () => String(Math.floor(1000 + Math.random() * 9000));

const getLeaveDaysCount = (startDate, endDate, leaveType = '', customDays = null) => {
  if (leaveType === 'Half Day') return 0.5;
  if (leaveType === 'Medical Leave' && customDays !== null && customDays !== undefined && customDays !== '') {
    const parsed = Number(customDays);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  if (!startDate || !endDate) return 1;
  const start = new Date(startDate + 'T00:00:00');
  const end = new Date(endDate + 'T00:00:00');
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1);
};

const formatDays = (num) => {
  const n = Number(num || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
};

const SEED_STAFF = [
  { id: 'staff-1', mobile: '9876543210', pin: '4821', name: 'Dr. J. P. Singh', designation: 'Professor & HOD', department: 'Teaching', staffType: 'Permanent', subject: 'Commerce', casualQuota: 12 },
  { id: 'staff-2', mobile: '9876543211', pin: '7392', name: 'Prof. Sanjay Khanna', designation: 'Associate Professor', department: 'Teaching', staffType: 'Permanent', subject: 'Economics', casualQuota: 12 },
  { id: 'staff-3', mobile: '9876543212', pin: '6154', name: 'Ritu Jaitley', designation: 'Assistant Professor', department: 'Teaching', staffType: 'Permanent', subject: 'English Literature', casualQuota: 12 },
  { id: 'staff-4', mobile: '9876543213', pin: '2948', name: 'Dr. Meenakshi Sharma', designation: 'Associate Professor', department: 'Teaching', staffType: 'Permanent', subject: 'Computer Science', casualQuota: 12 },
  { id: 'staff-5', mobile: '9876543214', pin: '8537', name: 'Lalit Sharma', designation: 'Office Superintendent', department: 'Non-Teaching', staffType: 'Permanent', subject: 'Administration', casualQuota: 12 },
  { id: 'staff-6', mobile: '9876543215', pin: '3719', name: 'Joginder Sharma', designation: 'Senior Clerk', department: 'Non-Teaching', staffType: 'Permanent', subject: 'Accounts', casualQuota: 12 },
  { id: 'staff-7', mobile: '9876543216', pin: '5284', name: 'Harpreet Kaur', designation: 'Lab Assistant', department: 'Non-Teaching', staffType: 'Permanent', subject: 'Physics Lab', casualQuota: 12 },
  { id: 'staff-8', mobile: '9876543217', pin: '9163', name: 'Rajesh Verma', designation: 'Lab Technician', department: 'Non-Teaching', staffType: 'Contractual', subject: 'Chemistry Lab', casualQuota: 12 },
  { id: 'staff-9', mobile: '9876543218', pin: '1472', name: 'Sunita Rani', designation: 'Library Restorer', department: 'Non-Teaching', staffType: 'Permanent', subject: 'Central Library', casualQuota: 12 },
  { id: 'staff-10', mobile: '9876543219', pin: '6825', name: 'Vikramjit Singh', designation: 'Data Entry Operator', department: 'Non-Teaching', staffType: 'Contractual', subject: 'Principal Office', casualQuota: 12 },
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
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
        styles[dept] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {dept}
    </span>
  );
};

export default function App() {
  // 'welcome' | 'operator' | 'employee' | 'principal'
  const [role, setRole] = useState('welcome');
  const [welcomeLoginView, setWelcomeLoginView] = useState(null); // null | 'operator' | 'employee' | 'principal'
  const [operatorTab, setOperatorTab] = useState('attendance');
  const [directoryView, setDirectoryView] = useState('active'); // 'active' | 'trash'
  const [selectedDate, setSelectedDate] = useState(getTodayString());

  // Live Firestore State
  const [staffList, setStaffList] = useState([]);
  const [attendanceDocs, setAttendanceDocs] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  // Welcome / Portal Login Form State
  const [opPinInput, setOpPinInput] = useState('');
  const [opLoginError, setOpLoginError] = useState('');
  const [prinPinInput, setPrinPinInput] = useState('');
  const [prinLoginError, setPrinLoginError] = useState('');

  // Quick Switch to Principal Modal (from Operator header)
  const [showSwitchPrincipalModal, setShowSwitchPrincipalModal] = useState(false);
  const [switchPrinPin, setSwitchPrinPin] = useState('');
  const [switchPrinError, setSwitchPrinError] = useState('');

  // Principal "On Leave" Details Modal
  const [showOnLeaveModal, setShowOnLeaveModal] = useState(false);

  // Principal Selected Employee Leave Details Modal
  const [principalSelectedStaff, setPrincipalSelectedStaff] = useState(null);

  // Employee Login State (Mobile Number + 4-digit PIN)
  const [empMobileInput, setEmpMobileInput] = useState('');
  const [empPinInput, setEmpPinInput] = useState('');
  const [loggedInEmployee, setLoggedInEmployee] = useState(null);
  const [empLoginError, setEmpLoginError] = useState('');
  const [empLeaveForm, setEmpLeaveForm] = useState({
    leaveType: 'Casual Leave',
    startDate: getTodayString(),
    endDate: getTodayString(),
    medicalDays: '1',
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
    medicalDays: '1',
    reason: '',
  });
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const [staffForm, setStaffForm] = useState({
    mobile: '',
    pin: generateRandomPin(),
    name: '',
    designation: '',
    department: 'Teaching',
    staffType: 'Permanent',
    subject: '',
    casualQuota: '12',
  });
  const [submittingStaff, setSubmittingStaff] = useState(false);

  // Staff Detail Popup Card (for Data Feeder screenshot & CL Quota edit)
  const [selectedStaffCard, setSelectedStaffCard] = useState(null);
  const [editCasualQuota, setEditCasualQuota] = useState('12');
  const [savingQuota, setSavingQuota] = useState(false);

  // Delete Staff Modal (Warning -> Operator PIN -> Trash / Permanent Delete)
  const [deleteTarget, setDeleteTarget] = useState(null); // { staff, mode: 'trash' | 'permanent' }
  const [deleteStep, setDeleteStep] = useState('warning'); // 'warning' | 'pin'
  const [deletePinInput, setDeletePinInput] = useState('');
  const [deletePinError, setDeletePinError] = useState('');
  const [deletingStaff, setDeletingStaff] = useState(false);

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

  // Split Active & Trashed Staff
  const activeStaff = useMemo(
    () => staffList.filter((s) => !s.isDeleted),
    [staffList]
  );
  const trashedStaff = useMemo(
    () => staffList.filter((s) => s.isDeleted),
    [staffList]
  );

  // Casual Leave is the main balance (Station Leave & Half Day deduct from CL; Medical Leave is employee-entered total taken)
  const getStaffLeaveSummary = (staffObj) => {
    const staffId = typeof staffObj === 'object' ? staffObj?.id : staffObj;
    const rawCL =
      typeof staffObj === 'object' && staffObj?.casualQuota !== undefined
        ? Number(staffObj.casualQuota)
        : staffList.find((s) => s.id === staffId)?.casualQuota;

    const totalCL = rawCL !== undefined && !Number.isNaN(rawCL) ? Number(rawCL) : DEFAULT_CASUAL_QUOTA;
    let usedCL = 0;
    let stationUsed = 0;
    let halfDayCount = 0;
    let medicalUsed = 0;

    if (staffId) {
      leaveRequests.forEach((l) => {
        if (l.staffId === staffId && l.status === 'Approved') {
          if (l.leaveType === 'Casual Leave') {
            usedCL += getLeaveDaysCount(l.startDate, l.endDate, l.leaveType);
          } else if (l.leaveType === 'Station Leave') {
            const d = getLeaveDaysCount(l.startDate, l.endDate, l.leaveType);
            stationUsed += d;
            usedCL += d;
          } else if (l.leaveType === 'Half Day') {
            halfDayCount += 1;
            usedCL += 0.5;
          } else if (l.leaveType === 'Medical Leave') {
            medicalUsed += getLeaveDaysCount(l.startDate, l.endDate, l.leaveType, l.medicalDays);
          }
        }
      });
    }

    return {
      totalCL,
      usedCL,
      remainingCL: Math.max(0, totalCL - usedCL),
      stationUsed,
      halfDayCount,
      medicalUsed,
    };
  };

  const handleUpdateCasualQuota = async () => {
    if (!selectedStaffCard) return;
    const num = Math.max(0, Number(editCasualQuota));
    if (Number.isNaN(num)) {
      showToast('Please enter a valid number for Casual Leave quota.', 'error');
      return;
    }
    setSavingQuota(true);
    try {
      await updateDoc(doc(db, 'staff', selectedStaffCard.id), {
        casualQuota: num,
      });
      setSelectedStaffCard((prev) => ({ ...prev, casualQuota: num }));
      showToast(`Casual Leave quota updated to ${num} for ${selectedStaffCard.name}!`, 'success');
    } catch (err) {
      showToast('Error updating Casual Leave quota.', 'error');
    }
    setSavingQuota(false);
  };

  const savedDayRecords = useMemo(() => {
    const found = attendanceDocs.find((d) => d.id === selectedDate || d.date === selectedDate);
    return found?.records || {};
  }, [attendanceDocs, selectedDate]);

  useEffect(() => {
    const nextDraft = {};
    activeStaff.forEach((s) => {
      nextDraft[s.id] = savedDayRecords[s.id] || 'Present';
    });
    setDraftAttendance(nextDraft);
  }, [activeStaff, savedDayRecords, selectedDate]);

  const kpiStats = useMemo(() => {
    const total = activeStaff.length;
    let present = 0;
    let onLeave = 0;
    let absent = 0;
    let halfDay = 0;

    activeStaff.forEach((s) => {
      const st = savedDayRecords[s.id] || draftAttendance[s.id] || 'Present';
      if (st === 'Present') present += 1;
      else if (st === 'On Leave') onLeave += 1;
      else if (st === 'Absent') absent += 1;
      else if (st === 'Half Day') halfDay += 1;
    });

    const pendingLeaves = leaveRequests.filter((l) => l.status === 'Pending').length;
    return { total, present, onLeave, absent, halfDay, pendingLeaves };
  }, [activeStaff, savedDayRecords, draftAttendance, leaveRequests]);

  // Staff currently On Leave on selectedDate with number of days
  const onLeaveDetailsList = useMemo(() => {
    return activeStaff
      .filter((s) => {
        const st = savedDayRecords[s.id] || draftAttendance[s.id] || 'Present';
        return st === 'On Leave';
      })
      .map((s) => {
        const activeLeave =
          leaveRequests.find(
            (l) =>
              l.staffId === s.id &&
              l.status === 'Approved' &&
              l.startDate <= selectedDate &&
              l.endDate >= selectedDate
          ) ||
          leaveRequests.find(
            (l) =>
              l.staffId === s.id &&
              l.startDate <= selectedDate &&
              l.endDate >= selectedDate
          );

        return {
          staffId: s.id,
          name: s.name,
          designation: s.designation,
          department: s.department,
          leaveType: activeLeave?.leaveType || 'Marked On Leave',
          startDate: activeLeave?.startDate || selectedDate,
          endDate: activeLeave?.endDate || selectedDate,
          days: activeLeave
            ? getLeaveDaysCount(activeLeave.startDate, activeLeave.endDate, activeLeave.leaveType, activeLeave.medicalDays)
            : 1,
          status: activeLeave?.status || 'Marked Manually',
        };
      });
  }, [activeStaff, savedDayRecords, draftAttendance, leaveRequests, selectedDate]);

  // Leave history for Principal-clicked employee
  const principalSelectedStaffHistory = useMemo(() => {
    if (!principalSelectedStaff) return [];
    return leaveRequests.filter((l) => l.staffId === principalSelectedStaff.id);
  }, [leaveRequests, principalSelectedStaff]);

  const filteredStaff = useMemo(() => {
    return activeStaff.filter((s) => {
      const matchesDept = deptFilter === 'All' || s.department === deptFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        (s.name || '').toLowerCase().includes(q) ||
        (s.mobile || '').toLowerCase().includes(q) ||
        (s.designation || '').toLowerCase().includes(q) ||
        (s.subject || '').toLowerCase().includes(q);
      return matchesDept && matchesQuery;
    });
  }, [activeStaff, deptFilter, searchQuery]);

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
  const myLeaveSummary = useMemo(() => {
    return getStaffLeaveSummary(loggedInEmployee);
  }, [leaveRequests, loggedInEmployee, staffList]);

  const myLeaveHistory = useMemo(() => {
    if (!loggedInEmployee) return [];
    return leaveRequests.filter((l) => l.staffId === loggedInEmployee.id);
  }, [leaveRequests, loggedInEmployee]);

  // --- Portal Login / Logout Handlers ---
  const handleLogoutToWelcome = () => {
    setRole('welcome');
    setWelcomeLoginView(null);
    setLoggedInEmployee(null);
    setOpPinInput('');
    setOpLoginError('');
    setPrinPinInput('');
    setPrinLoginError('');
    setEmpMobileInput('');
    setEmpPinInput('');
    setEmpLoginError('');
  };

  const handleOperatorLogin = (e) => {
    e.preventDefault();
    if (opPinInput.trim() === OPERATOR_PIN) {
      setOpPinInput('');
      setOpLoginError('');
      setWelcomeLoginView(null);
      setRole('operator');
    } else {
      setOpLoginError('Galat Operator PIN. Dobara koshish karein.');
    }
  };

  const handlePrincipalLogin = (e) => {
    e.preventDefault();
    if (prinPinInput.trim() === PRINCIPAL_PIN) {
      setPrinPinInput('');
      setPrinLoginError('');
      setWelcomeLoginView(null);
      setRole('principal');
    } else {
      setPrinLoginError('Galat Principal PIN. Dobara koshish karein.');
    }
  };

  const handleSwitchToPrincipal = (e) => {
    e.preventDefault();
    if (switchPrinPin.trim() === PRINCIPAL_PIN) {
      setShowSwitchPrincipalModal(false);
      setSwitchPrinPin('');
      setSwitchPrinError('');
      setRole('principal');
    } else {
      setSwitchPrinError('Galat Principal PIN. Dobara koshish karein.');
    }
  };

  const handleEmployeeLogin = (e) => {
    e.preventDefault();
    const enteredMobile = empMobileInput.trim();
    const enteredPin = empPinInput.trim();

    const found = activeStaff.find((s) => {
      const staffKey = String(s.mobile || s.empId || s.id).trim();
      return staffKey.toLowerCase() === enteredMobile.toLowerCase();
    });

    if (!found) {
      setEmpLoginError('Mobile Number / ID not found. Please check with office.');
      return;
    }

    const expectedPin = String(found.pin || '1234').trim();
    if (enteredPin !== expectedPin) {
      setEmpLoginError('Incorrect 4-digit PIN. Please try again.');
      return;
    }

    setLoggedInEmployee(found);
    setEmpLoginError('');
    setEmpMobileInput('');
    setEmpPinInput('');
    setWelcomeLoginView(null);
    setRole('employee');
  };

  // --- Delete / Trash / Restore Staff Handlers ---
  const openDeleteModal = (staff, mode = 'trash') => {
    setDeleteTarget({ staff, mode });
    setDeleteStep('warning');
    setDeletePinInput('');
    setDeletePinError('');
  };

  const closeDeleteModal = () => {
    setDeleteTarget(null);
    setDeleteStep('warning');
    setDeletePinInput('');
    setDeletePinError('');
  };

  const handleConfirmDeleteWithPin = async (e) => {
    e.preventDefault();
    if (deletePinInput.trim() !== OPERATOR_PIN) {
      setDeletePinError('Galat Operator / Feeder PIN! Delete cancelled.');
      return;
    }
    if (!deleteTarget) return;
    setDeletingStaff(true);
    try {
      if (deleteTarget.mode === 'trash') {
        await updateDoc(doc(db, 'staff', deleteTarget.staff.id), {
          isDeleted: true,
          deletedAt: new Date().toISOString(),
        });
        showToast(`${deleteTarget.staff.name} ko Trash mein bhej diya gaya hai.`, 'success');
      } else {
        await deleteDoc(doc(db, 'staff', deleteTarget.staff.id));
        showToast(`${deleteTarget.staff.name} permanently delete ho gaye.`, 'error');
      }
      closeDeleteModal();
    } catch (err) {
      showToast('Error deleting staff record.', 'error');
    }
    setDeletingStaff(false);
  };

  const handleRestoreStaff = async (staff) => {
    try {
      await updateDoc(doc(db, 'staff', staff.id), {
        isDeleted: false,
        deletedAt: null,
      });
      showToast(`${staff.name} wapas Staff Directory mein restore ho gaye!`, 'success');
    } catch (err) {
      showToast('Error restoring staff record.', 'error');
    }
  };

  // --- Leave Submission Handlers ---
  const handleEmpSubmitLeave = async (e) => {
    e.preventDefault();
    if (!loggedInEmployee || !empLeaveForm.reason.trim()) {
      showToast('Please enter a reason for leave.', 'error');
      return;
    }
    const isMedical = empLeaveForm.leaveType === 'Medical Leave';
    const medicalDaysNum = isMedical ? Math.max(0.5, Number(empLeaveForm.medicalDays) || 1) : null;

    setSubmittingEmpLeave(true);
    try {
      await addDoc(collection(db, 'leaves'), {
        staffId: loggedInEmployee.id,
        staffName: loggedInEmployee.name,
        designation: loggedInEmployee.designation || '',
        department: loggedInEmployee.department || '',
        leaveType: empLeaveForm.leaveType,
        startDate: empLeaveForm.startDate,
        endDate: empLeaveForm.leaveType === 'Half Day' ? empLeaveForm.startDate : empLeaveForm.endDate,
        ...(isMedical ? { medicalDays: medicalDaysNum } : {}),
        reason: empLeaveForm.reason.trim(),
        status: 'Pending',
        remarks: '',
        createdAt: new Date().toISOString(),
      });
      setEmpLeaveForm({
        leaveType: 'Casual Leave',
        startDate: selectedDate,
        endDate: selectedDate,
        medicalDays: '1',
        reason: '',
      });
      showToast('Leave request sent live to Principal!', 'success');
    } catch (err) {
      showToast('Error submitting leave request.', 'error');
    }
    setSubmittingEmpLeave(false);
  };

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
    const isMedical = leaveForm.leaveType === 'Medical Leave';
    const medicalDaysNum = isMedical ? Math.max(0.5, Number(leaveForm.medicalDays) || 1) : null;

    setSubmittingLeave(true);
    try {
      const member = activeStaff.find((s) => s.id === leaveForm.staffId);
      await addDoc(collection(db, 'leaves'), {
        staffId: leaveForm.staffId,
        staffName: member?.name || 'Unknown',
        designation: member?.designation || '',
        department: member?.department || '',
        leaveType: leaveForm.leaveType,
        startDate: leaveForm.startDate,
        endDate: leaveForm.leaveType === 'Half Day' ? leaveForm.startDate : leaveForm.endDate,
        ...(isMedical ? { medicalDays: medicalDaysNum } : {}),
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
        medicalDays: '1',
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
    const cleanMobile = staffForm.mobile.trim();
    const cleanPin = staffForm.pin.trim();

    if (!cleanMobile || !cleanPin || !staffForm.name.trim() || !staffForm.designation.trim()) {
      showToast('Please enter Mobile Number, 4-digit PIN, Name, and Designation.', 'error');
      return;
    }
    if (!/^\d{4}$/.test(cleanPin)) {
      showToast('PIN must be exactly 4 digits.', 'error');
      return;
    }
    const duplicate = activeStaff.find(
      (s) => String(s.mobile || '').trim() === cleanMobile
    );
    if (duplicate) {
      showToast('This Mobile Number is already registered to another staff member.', 'error');
      return;
    }
    setSubmittingStaff(true);
    try {
      const id = `staff-${Date.now()}`;
      await setDoc(doc(db, 'staff', id), {
        id,
        mobile: cleanMobile,
        pin: cleanPin,
        name: staffForm.name.trim(),
        designation: staffForm.designation.trim(),
        department: staffForm.department,
        staffType: staffForm.staffType,
        subject: staffForm.subject.trim() || staffForm.department,
        casualQuota: Number(staffForm.casualQuota) || DEFAULT_CASUAL_QUOTA,
        isDeleted: false,
        createdAt: new Date().toISOString(),
      });
      setStaffForm({
        mobile: '',
        pin: generateRandomPin(),
        name: '',
        designation: '',
        department: 'Teaching',
        staffType: 'Permanent',
        subject: '',
        casualQuota: '12',
      });
      showToast(`Staff added! Mobile: ${cleanMobile} | PIN: ${cleanPin}`, 'success');
    } catch (err) {
      showToast('Error adding staff member.', 'error');
    }
    setSubmittingStaff(false);
  };

  const handleLeaveDecision = async (leave, decision) => {
    const remarks = (remarksMap[leave.id] || '').trim();
    try {
      await updateDoc(doc(db, 'leaves', leave.id), {
        status: decision,
        remarks:
          remarks ||
          (decision === 'Approved'
            ? 'Approved by Principal.'
            : 'Disapproved by Principal.'),
        decidedAt: new Date().toISOString(),
        decidedBy: 'Dr. Rakesh Kumar (Principal)',
      });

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
        await setDoc(doc(db, 'attendance', selectedDate), {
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
      showToast('Error updating leave status.', 'error');
    }
  };

  const handleExportCSV = () => {
    const headers = ['Date', 'Mobile No', 'Staff Name', 'Designation', 'Department', 'Staff Type', 'Status'];
    const rows = activeStaff.map((s) => {
      const status = savedDayRecords[s.id] || draftAttendance[s.id] || 'Present';
      return [
        selectedDate,
        `"${s.mobile || s.id}"`,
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

  // --- WELCOME / ENTRY PORTAL SCREEN ---
  if (role === 'welcome') {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col justify-between font-sans">
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-xl border text-sm font-medium ${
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

        <header className="bg-[#0F2547] text-white border-b-4 border-[#C59B27] py-6 px-4 text-center shadow-md">
          <div className="max-w-4xl mx-auto flex flex-col items-center gap-3">
            <div className="w-16 h-16 rounded-2xl bg-white/10 border border-[#C59B27]/70 flex items-center justify-center p-1.5">
              <img
                src="/logo.png"
                alt="Hindu College Amritsar Logo"
                className="w-full h-full object-contain rounded-lg"
              />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Welcome to Hindu College Amritsar Online Portal
              </h1>
              <p className="text-xs sm:text-sm text-[#E8D5A3] mt-1 font-medium">
                Daily Staff Attendance & Leave Management System
              </p>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 px-8 py-6 text-sm text-slate-500 shadow-sm">
              Loading portal data from Firebase...
            </div>
          ) : !welcomeLoginView ? (
            <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-3 gap-5">
              <button
                onClick={() => {
                  setWelcomeLoginView('operator');
                  setOpPinInput('');
                  setOpLoginError('');
                }}
                className="bg-white rounded-2xl border-2 border-slate-200 hover:border-[#0F2547] p-6 shadow-sm hover:shadow-md transition-all text-left flex flex-col items-start gap-4 cursor-pointer group"
              >
                <div className="p-3 rounded-xl bg-[#0F2547] text-[#C59B27] group-hover:scale-105 transition-transform">
                  <UserCog className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#0F2547]">Operator Login</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Data Feeder console for daily attendance, leave entries & staff management.
                  </p>
                </div>
                <span className="mt-auto text-xs font-bold text-[#0F2547] group-hover:underline">
                  Enter Operator PIN →
                </span>
              </button>

              <button
                onClick={() => {
                  setWelcomeLoginView('employee');
                  setEmpMobileInput('');
                  setEmpPinInput('');
                  setEmpLoginError('');
                }}
                className="bg-white rounded-2xl border-2 border-slate-200 hover:border-[#C59B27] p-6 shadow-sm hover:shadow-md transition-all text-left flex flex-col items-start gap-4 cursor-pointer group"
              >
                <div className="p-3 rounded-xl bg-amber-50 text-[#0F2547] border border-[#C59B27]/60 group-hover:scale-105 transition-transform">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#0F2547]">Staff Login</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Check remaining leave balance, apply for leave & view leave status.
                  </p>
                </div>
                <span className="mt-auto text-xs font-bold text-[#0F2547] group-hover:underline">
                  Login with Mobile & PIN →
                </span>
              </button>

              <button
                onClick={() => {
                  setWelcomeLoginView('principal');
                  setPrinPinInput('');
                  setPrinLoginError('');
                }}
                className="bg-white rounded-2xl border-2 border-slate-200 hover:border-[#0F2547] p-6 shadow-sm hover:shadow-md transition-all text-left flex flex-col items-start gap-4 cursor-pointer group"
              >
                <div className="p-3 rounded-xl bg-[#0F2547] text-white group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-6 h-6 text-[#C59B27]" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#0F2547]">Principal Login</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    View live college attendance, approve/disapprove leaves & print reports.
                  </p>
                </div>
                <span className="mt-auto text-xs font-bold text-[#0F2547] group-hover:underline">
                  Enter Principal PIN →
                </span>
              </button>
            </div>
          ) : (
            <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-lg p-6">
              <button
                onClick={() => setWelcomeLoginView(null)}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0F2547] mb-5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Portal Home
              </button>

              {welcomeLoginView === 'operator' && (
                <form onSubmit={handleOperatorLogin} className="space-y-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2.5 rounded-xl bg-[#0F2547] text-[#C59B27]">
                      <UserCog className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#0F2547]">Operator Login</h2>
                      <p className="text-xs text-slate-500">Enter 4-digit Feeder PIN</p>
                    </div>
                  </div>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    required
                    placeholder="••••"
                    value={opPinInput}
                    onChange={(e) => {
                      setOpPinInput(e.target.value);
                      setOpLoginError('');
                    }}
                    className="w-full px-4 py-2.5 text-center text-lg tracking-[0.5em] font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                  />
                  {opLoginError && (
                    <p className="text-xs font-semibold text-rose-600 text-center">{opLoginError}</p>
                  )}
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#0F2547] text-white text-sm font-semibold rounded-lg hover:bg-[#163461] cursor-pointer"
                  >
                    Open Data Feeder Console
                  </button>
                </form>
              )}

              {welcomeLoginView === 'employee' && (
                <form onSubmit={handleEmployeeLogin} className="space-y-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2.5 rounded-xl bg-[#0F2547] text-[#C59B27]">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#0F2547]">Staff Login</h2>
                      <p className="text-xs text-slate-500">Enter Mobile Number & 4-Digit PIN</p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number / ID</label>
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="e.g. 9876543210"
                      value={empMobileInput}
                      onChange={(e) => {
                        setEmpMobileInput(e.target.value);
                        setEmpLoginError('');
                      }}
                      className="w-full px-4 py-2.5 text-center text-base font-bold tracking-wider border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">4-Digit Secret PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      required
                      placeholder="••••"
                      value={empPinInput}
                      onChange={(e) => {
                        setEmpPinInput(e.target.value.replace(/\D/g, ''));
                        setEmpLoginError('');
                      }}
                      className="w-full px-4 py-2.5 text-center text-lg font-bold tracking-[0.5em] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                    />
                  </div>
                  {empLoginError && (
                    <p className="text-xs font-semibold text-rose-600 text-center">{empLoginError}</p>
                  )}
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#0F2547] text-white text-sm font-semibold rounded-lg hover:bg-[#163461] cursor-pointer"
                  >
                    Login to My Leave Portal
                  </button>
                </form>
              )}

              {welcomeLoginView === 'principal' && (
                <form onSubmit={handlePrincipalLogin} className="space-y-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2.5 rounded-xl bg-[#0F2547] text-[#C59B27]">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#0F2547]">Principal Login</h2>
                      <p className="text-xs text-slate-500">Enter 4-digit Principal PIN</p>
                    </div>
                  </div>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    required
                    placeholder="••••"
                    value={prinPinInput}
                    onChange={(e) => {
                      setPrinPinInput(e.target.value);
                      setPrinLoginError('');
                    }}
                    className="w-full px-4 py-2.5 text-center text-lg tracking-[0.5em] font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                  />
                  {prinLoginError && (
                    <p className="text-xs font-semibold text-rose-600 text-center">{prinLoginError}</p>
                  )}
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#0F2547] text-white text-sm font-semibold rounded-lg hover:bg-[#163461] cursor-pointer"
                  >
                    Open Principal Dashboard
                  </button>
                </form>
              )}
            </div>
          )}
        </main>

        <footer className="py-5 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
          <div className="flex flex-col items-center justify-center gap-1">
            <div className="flex items-center justify-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#C59B27]" />
              <span>Hindu College, Amritsar • Official Online Attendance & Leave Portal</span>
            </div>
            <p className="text-[11px] font-medium text-slate-400">
              Develop by Hindu Innvotech © 2027
            </p>
          </div>
        </footer>
      </div>
    );
  }

  // --- AUTHENTICATED DASHBOARD ---
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-800 font-sans">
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
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-white/10 border border-[#C59B27]/60 flex items-center justify-center shrink-0">
                <img
                  src="/logo.png"
                  alt="Hindu College Amritsar Logo"
                  className="w-10 h-10 object-contain rounded-lg"
                />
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

            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto print:hidden">
              {role === 'principal' && (
                <button
                  onClick={() => setRole('operator')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#C59B27] text-[#0F2547] hover:bg-[#d4a92e] shadow-sm transition-all cursor-pointer"
                >
                  <UserCog className="w-4 h-4" />
                  <span>Operator / Data Feeder</span>
                </button>
              )}

              {role === 'operator' && (
                <button
                  onClick={() => {
                    setSwitchPrinPin('');
                    setSwitchPrinError('');
                    setShowSwitchPrincipalModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#C59B27] text-[#0F2547] hover:bg-[#d4a92e] shadow-sm transition-all cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Principal View</span>
                  {kpiStats.pendingLeaves > 0 && (
                    <span className="ml-0.5 inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-600 text-white">
                      {kpiStats.pendingLeaves}
                    </span>
                  )}
                </button>
              )}

              <button
                onClick={handleLogoutToWelcome}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#C59B27]" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#0F2547]/5 text-[#0F2547]">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                {role === 'principal'
                  ? 'Principal Dashboard — Dr. Rakesh Kumar'
                  : role === 'employee'
                  ? 'Employee Self-Service Portal'
                  : 'Operator / Data Feeder Console'}
              </p>
              <p className="text-sm font-bold text-[#0F2547]">
                Date:{' '}
                {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-IN', {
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

        {/* --- OPERATOR / DATA FEEDER VIEW --- */}
        {role === 'operator' && (
          <div className="space-y-5">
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
                              <div className="font-semibold text-sm text-[#0F2547]">{staff.name}</div>
                              <div className="text-xs text-slate-500">
                                {staff.designation}{staff.subject ? ` • ${staff.subject}` : ''}
                              </div>
                            </td>
                            <td className="py-3.5 px-4"><DeptBadge dept={staff.department} /></td>
                            <td className="py-3.5 px-4">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                {ATTENDANCE_STATUSES.map((st) => {
                                  const active = current === st;
                                  let activeClass = 'bg-[#0F2547] text-white border-[#0F2547]';
                                  if (st === 'Present') activeClass = 'bg-emerald-600 text-white border-emerald-600';
                                  if (st === 'On Leave') activeClass = 'bg-amber-500 text-white border-amber-500';
                                  if (st === 'Absent') activeClass = 'bg-rose-600 text-white border-rose-600';
                                  if (st === 'Half Day') activeClass = 'bg-sky-600 text-white border-sky-600';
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
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {operatorTab === 'leave' && (
              <div className="max-w-2xl bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                <h2 className="text-lg font-bold text-[#0F2547] mb-1">Submit Staff Leave Entry</h2>
                <p className="text-xs text-slate-500 mb-5">
                  Station Leave aur Half Day (0.5) aapki Casual Leave se cut hongi. Medical Leave ke din khud enter karein.
                </p>
                <form onSubmit={handleSubmitLeave} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Select Staff Member *</label>
                    <select
                      required
                      value={leaveForm.staffId}
                      onChange={(e) => setLeaveForm({ ...leaveForm, staffId: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                    >
                      <option value="">-- Choose Staff Member --</option>
                      {activeStaff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.mobile || s.id} - {s.department})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Type *</label>
                      <select
                        value={leaveForm.leaveType}
                        onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                      >
                        {LEAVE_TYPES.map((lt) => (
                          <option key={lt} value={lt}>{lt}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {leaveForm.leaveType === 'Half Day' ? 'Date *' : 'Start Date *'}
                      </label>
                      <input
                        type="date"
                        required
                        value={leaveForm.startDate}
                        onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                      />
                    </div>
                    {leaveForm.leaveType === 'Medical Leave' ? (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Medical Days *</label>
                        <input
                          type="number"
                          min="0.5"
                          step="0.5"
                          required
                          placeholder="e.g. 3"
                          value={leaveForm.medicalDays}
                          onChange={(e) => setLeaveForm({ ...leaveForm, medicalDays: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 font-semibold"
                        />
                      </div>
                    ) : leaveForm.leaveType !== 'Half Day' ? (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">End Date *</label>
                        <input
                          type="date"
                          required
                          min={leaveForm.startDate}
                          value={leaveForm.endDate}
                          onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                        />
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Reason / Application Summary *</label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Enter reason for leave..."
                      value={leaveForm.reason}
                      onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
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

            {operatorTab === 'tracker' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/60">
                  <h2 className="text-base font-bold text-[#0F2547]">Leave Status Tracker</h2>
                  <p className="text-xs text-slate-500">Live view of all submitted leave entries and Principal remarks.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4 font-semibold">Staff Member</th>
                        <th className="py-3 px-4 font-semibold">Leave Details</th>
                        <th className="py-3 px-4 font-semibold">Days</th>
                        <th className="py-3 px-4 font-semibold">Reason</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold">Principal Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {leaveRequests.map((l) => {
                        const d = getLeaveDaysCount(l.startDate, l.endDate, l.leaveType, l.medicalDays);
                        return (
                          <tr key={l.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-sm text-[#0F2547]">{l.staffName}</div>
                              <div className="text-xs text-slate-500">{l.department}</div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="text-xs font-semibold text-slate-800">{l.leaveType}</div>
                              <div className="text-xs text-slate-500">
                                {l.startDate}{l.endDate !== l.startDate ? ` to ${l.endDate}` : ''}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs font-bold text-amber-700">
                              {formatDays(d)} {d === 1 ? 'Day' : 'Days'}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">{l.reason}</td>
                            <td className="py-3.5 px-4"><StatusBadge status={l.status} /></td>
                            <td className="py-3.5 px-4 text-xs text-slate-600 italic">{l.remarks || 'Awaiting review'}</td>
                          </tr>
                        );
                      })}
                      {leaveRequests.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-sm text-slate-500">No leave entries submitted yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {operatorTab === 'directory' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 h-fit">
                  <h2 className="text-base font-bold text-[#0F2547] mb-1">Add New Staff Member</h2>
                  <p className="text-xs text-slate-500 mb-4">Set Mobile Number, 4-digit PIN & Casual Leave quota.</p>
                  <form onSubmit={handleAddStaff} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
                        <input
                          type="tel"
                          required
                          maxLength={10}
                          placeholder="e.g. 9876543210"
                          value={staffForm.mobile}
                          onChange={(e) => setStaffForm({ ...staffForm, mobile: e.target.value.replace(/\D/g, '') })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">4-Digit PIN *</label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            required
                            maxLength={4}
                            placeholder="4 digits"
                            value={staffForm.pin}
                            onChange={(e) => setStaffForm({ ...staffForm, pin: e.target.value.replace(/\D/g, '') })}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 font-bold tracking-widest text-center"
                          />
                          <button
                            type="button"
                            title="Generate Random PIN"
                            onClick={() => setStaffForm({ ...staffForm, pin: generateRandomPin() })}
                            className="px-2.5 py-2 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-[#0F2547] cursor-pointer"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dr. Amit Kumar"
                        value={staffForm.name}
                        onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Designation *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Assistant Professor"
                        value={staffForm.designation}
                        onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                        <select
                          value={staffForm.department}
                          onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                        >
                          {DEPARTMENTS.filter((d) => d !== 'All').map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Staff Type</label>
                        <select
                          value={staffForm.staffType}
                          onChange={(e) => setStaffForm({ ...staffForm, staffType: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                        >
                          <option value="Permanent">Permanent</option>
                          <option value="Contractual">Contractual</option>
                          <option value="Ad-hoc">Ad-hoc</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Subject / Section</label>
                      <input
                        type="text"
                        placeholder="e.g. Mathematics / Accounts"
                        value={staffForm.subject}
                        onChange={(e) => setStaffForm({ ...staffForm, subject: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Casual Leave Quota (Days/Year)</label>
                      <input
                        type="number"
                        min="0"
                        max="365"
                        value={staffForm.casualQuota}
                        onChange={(e) => setStaffForm({ ...staffForm, casualQuota: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 font-semibold"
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
                  <div className="p-4 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0F2547]">
                      {directoryView === 'active'
                        ? `Staff Directory (${activeStaff.length})`
                        : `Trash Bin (${trashedStaff.length})`}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDirectoryView('active')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          directoryView === 'active'
                            ? 'bg-[#0F2547] text-white'
                            : 'bg-white border border-slate-200 text-slate-600'
                        }`}
                      >
                        Active ({activeStaff.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDirectoryView('trash')}
                        className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          directoryView === 'trash'
                            ? 'bg-rose-600 text-white'
                            : 'bg-white border border-slate-200 text-rose-600 hover:bg-rose-50'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Trash ({trashedStaff.length})
                      </button>
                    </div>
                  </div>

                  {directoryView === 'active' ? (
                    <div className="overflow-x-auto max-h-[460px]">
                      <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 bg-slate-50">
                          <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                            <th className="py-2.5 px-4 font-semibold">Mobile / ID</th>
                            <th className="py-2.5 px-4 font-semibold">PIN</th>
                            <th className="py-2.5 px-4 font-semibold">Name</th>
                            <th className="py-2.5 px-4 font-semibold">Department</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {activeStaff.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-4 font-bold text-xs text-slate-700">{s.mobile || s.id}</td>
                              <td className="py-2.5 px-4">
                                <span className="inline-block px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 tracking-wider">
                                  {s.pin || '1234'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedStaffCard(s);
                                    setEditCasualQuota(String(s.casualQuota ?? DEFAULT_CASUAL_QUOTA));
                                  }}
                                  className="text-left group cursor-pointer"
                                  title="Click to view login details & leave balance"
                                >
                                  <div className="font-semibold text-[#0F2547] group-hover:underline">
                                    {s.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {s.designation}
                                  </div>
                                </button>
                              </td>
                              <td className="py-2.5 px-4"><DeptBadge dept={s.department} /></td>
                              <td className="py-2.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => openDeleteModal(s, 'trash')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold cursor-pointer"
                                  title="Move to Trash"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-[460px]">
                      <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 bg-rose-50/70">
                          <tr className="text-slate-600 text-xs uppercase tracking-wider border-b border-rose-200">
                            <th className="py-2.5 px-4 font-semibold">Name</th>
                            <th className="py-2.5 px-4 font-semibold">Mobile / ID</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {trashedStaff.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-4">
                                <div className="font-semibold text-slate-800">{s.name}</div>
                                <div className="text-[11px] text-slate-500">{s.designation} • {s.department}</div>
                              </td>
                              <td className="py-2.5 px-4 text-xs text-slate-600">{s.mobile || s.id}</td>
                              <td className="py-2.5 px-4">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreStaff(s)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    Restore
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openDeleteModal(s, 'permanent')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 text-xs font-semibold cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete Permanently
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {trashedStaff.length === 0 && (
                            <tr>
                              <td colSpan={3} className="py-10 text-center text-sm text-slate-500">
                                Trash khaali hai.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* --- EMPLOYEE SELF-SERVICE VIEW --- */}
        {role === 'employee' && loggedInEmployee && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Mobile: {loggedInEmployee.mobile || loggedInEmployee.id} • {loggedInEmployee.department}
                </p>
                <h2 className="text-lg font-bold text-[#0F2547]">{loggedInEmployee.name}</h2>
                <p className="text-xs text-slate-600">{loggedInEmployee.designation}</p>
              </div>
            </div>

            {/* Simplified Leave Balance Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border-2 border-[#0F2547]/20 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-[#0F2547] uppercase tracking-wider">Casual Leave Balance</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Station Leave & Half Day (0.5) isi se cut hoti hain
                    </p>
                  </div>
                  <p className="text-3xl font-bold text-[#0F2547]">
                    {formatDays(myLeaveSummary.remainingCL)}
                    <span className="text-xs font-normal text-slate-400"> / {formatDays(myLeaveSummary.totalCL)} left</span>
                  </p>
                </div>
                <p className="text-xs text-amber-700 font-medium mt-2">
                  Used: {formatDays(myLeaveSummary.usedCL)} days
                  {myLeaveSummary.stationUsed > 0 ? ` (Station: ${formatDays(myLeaveSummary.stationUsed)})` : ''}
                  {myLeaveSummary.halfDayCount > 0 ? ` (Half Day: ${myLeaveSummary.halfDayCount})` : ''}
                </p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-[#0F2547] uppercase tracking-wider">Medical Leave Taken</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Employee khud feed karein ki kitne din ki medical leave leni hai
                    </p>
                  </div>
                  <p className="text-3xl font-bold text-rose-700">
                    {formatDays(myLeaveSummary.medicalUsed)}
                    <span className="text-xs font-normal text-slate-400"> days</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Apply Leave Form */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 h-fit">
                <h3 className="text-base font-bold text-[#0F2547] mb-1">Apply for Leave</h3>
                <p className="text-xs text-slate-500 mb-4">Your request goes directly to the Principal for approval.</p>
                <form onSubmit={handleEmpSubmitLeave} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Type *</label>
                    <select
                      value={empLeaveForm.leaveType}
                      onChange={(e) => setEmpLeaveForm({ ...empLeaveForm, leaveType: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                    >
                      {LEAVE_TYPES.map((lt) => (
                        <option key={lt} value={lt}>{lt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {empLeaveForm.leaveType === 'Half Day' ? 'Date *' : 'Start Date *'}
                      </label>
                      <input
                        type="date"
                        required
                        value={empLeaveForm.startDate}
                        onChange={(e) => setEmpLeaveForm({ ...empLeaveForm, startDate: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                      />
                    </div>
                    {empLeaveForm.leaveType === 'Medical Leave' ? (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Medical Days *</label>
                        <input
                          type="number"
                          min="0.5"
                          step="0.5"
                          required
                          placeholder="e.g. 3"
                          value={empLeaveForm.medicalDays}
                          onChange={(e) => setEmpLeaveForm({ ...empLeaveForm, medicalDays: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 font-semibold"
                        />
                      </div>
                    ) : empLeaveForm.leaveType !== 'Half Day' ? (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">End Date *</label>
                        <input
                          type="date"
                          required
                          min={empLeaveForm.startDate}
                          value={empLeaveForm.endDate}
                          onChange={(e) => setEmpLeaveForm({ ...empLeaveForm, endDate: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                        />
                      </div>
                    ) : (
                      <div className="flex items-end pb-2 text-xs font-semibold text-amber-700">
                        0.5 Day CL se cut hoga
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Reason *</label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Reason for leave..."
                      value={empLeaveForm.reason}
                      onChange={(e) => setEmpLeaveForm({ ...empLeaveForm, reason: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingEmpLeave}
                    className="w-full py-2.5 bg-[#0F2547] text-white text-sm font-semibold rounded-lg hover:bg-[#163461] cursor-pointer disabled:opacity-60"
                  >
                    {submittingEmpLeave ? 'Submitting...' : 'Submit Leave Request'}
                  </button>
                </form>
              </div>

              {/* My Leave History */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50/60">
                  <h3 className="text-sm font-bold text-[#0F2547]">My Leave History ({myLeaveHistory.length})</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Dates</th>
                        <th className="py-3 px-4">Days</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Principal Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {myLeaveHistory.map((l) => {
                        const d = getLeaveDaysCount(l.startDate, l.endDate, l.leaveType, l.medicalDays);
                        return (
                          <tr key={l.id}>
                            <td className="py-3 px-4 font-semibold text-[#0F2547]">{l.leaveType}</td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {l.startDate}{l.endDate !== l.startDate ? ` to ${l.endDate}` : ''}
                            </td>
                            <td className="py-3 px-4 text-xs font-bold text-amber-700">
                              {formatDays(d)} {d === 1 ? 'Day' : 'Days'}
                            </td>
                            <td className="py-3 px-4"><StatusBadge status={l.status} /></td>
                            <td className="py-3 px-4 text-xs text-slate-500 italic">{l.remarks || 'Pending'}</td>
                          </tr>
                        );
                      })}
                      {myLeaveHistory.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                            Abhi tak koi leave apply nahi ki gayi hai.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- PRINCIPAL VIEW --- */}
        {role === 'principal' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">Total Staff</span>
                  <Users className="w-4 h-4 text-[#0F2547]" />
                </div>
                <div className="text-2xl font-bold text-[#0F2547]">{kpiStats.total}</div>
              </div>
              <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-emerald-700 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">Present Today</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-bold text-emerald-700">{kpiStats.present}</div>
              </div>
              <button
                type="button"
                onClick={() => setShowOnLeaveModal(true)}
                className="text-left bg-white hover:bg-amber-50/70 rounded-xl border-2 border-amber-300 hover:border-amber-500 p-4 shadow-sm transition-all cursor-pointer group"
                title="Click to view staff on leave & days"
              >
                <div className="flex items-center justify-between text-amber-800 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">On Leave</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-amber-700">{kpiStats.onLeave}</span>
                  <span className="text-[11px] font-semibold text-amber-700 group-hover:underline">
                    View details →
                  </span>
                </div>
              </button>
              <div className="bg-white rounded-xl border border-rose-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-rose-700 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">Absent / Half</span>
                  <XCircle className="w-4 h-4 text-rose-600" />
                </div>
                <div className="text-2xl font-bold text-rose-700">{kpiStats.absent + kpiStats.halfDay}</div>
              </div>
              <div className="col-span-2 lg:col-span-1 bg-[#0F2547] text-white rounded-xl border border-[#C59B27] p-4 shadow-sm">
                <div className="flex items-center justify-between text-[#E8D5A3] mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">Pending Leaves</span>
                  <AlertCircle className="w-4 h-4 text-[#C59B27]" />
                </div>
                <div className="text-2xl font-bold text-white">{kpiStats.pendingLeaves}</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden print:hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 bg-amber-50/60">
                <h2 className="text-base font-bold text-[#0F2547]">
                  Pending Leave Approvals Queue ({pendingQueue.length})
                </h2>
                <p className="text-xs text-slate-600">Review staff leave requests and approve or disapprove with optional remarks.</p>
              </div>
              {pendingQueue.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">All leave requests have been reviewed.</div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {pendingQueue.map((leave) => {
                    const days = getLeaveDaysCount(leave.startDate, leave.endDate, leave.leaveType, leave.medicalDays);
                    return (
                      <div key={leave.id} className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#0F2547] text-sm">{leave.staffName}</span>
                            <DeptBadge dept={leave.department} />
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">{leave.leaveType}</span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                              {formatDays(days)} {days === 1 ? 'Day' : 'Days'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">
                            {leave.designation} • <span className="font-semibold text-slate-700">{leave.startDate}{leave.endDate !== leave.startDate ? ` to ${leave.endDate}` : ''}</span>
                          </p>
                          <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">{leave.reason}</p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:w-[400px] shrink-0">
                          <input
                            type="text"
                            placeholder="Optional remarks..."
                            value={remarksMap[leave.id] || ''}
                            onChange={(e) => setRemarksMap((prev) => ({ ...prev, [leave.id]: e.target.value }))}
                            className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleLeaveDecision(leave, 'Approved')}
                              className="flex-1 sm:flex-none flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              <Check className="w-4 h-4" /> Approve
                            </button>
                            <button
                              onClick={() => handleLeaveDecision(leave, 'Disapproved')}
                              className="flex-1 sm:flex-none flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              <X className="w-4 h-4" /> Disapprove
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-slate-50/60">
                <div>
                  <h2 className="text-base font-bold text-[#0F2547]">Daily Attendance Overview</h2>
                  <p className="text-xs text-slate-500">Click any staff member's name to view remaining Casual Leave & leave dates taken</p>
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
                      <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
                    ))}
                  </select>
                  <select
                    value={principalStatusFilter}
                    onChange={(e) => setPrincipalStatusFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="All">All Statuses</option>
                    {ATTENDANCE_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                  <button
                    onClick={handleExportCSV}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  <button
                    onClick={handlePrint}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2547] text-white cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#C59B27]" /> Print Sheet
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
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => setPrincipalSelectedStaff(s)}
                              className="font-semibold text-sm text-[#0F2547] hover:underline text-left cursor-pointer"
                              title="Click to view remaining leave balance & history"
                            >
                              {s.name}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{s.designation}</td>
                          <td className="py-3 px-4"><DeptBadge dept={s.department} /></td>
                          <td className="py-3 px-4 text-right"><StatusBadge status={st} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-center text-xs text-slate-500 print:hidden">
        <div className="flex items-center justify-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-[#C59B27]" />
          <span>Hindu College, Amritsar • Institutional Attendance & Leave Portal</span>
        </div>
      </footer>

      {/* Principal Clicked Employee Leave Details & History Modal */}
      {principalSelectedStaff && (() => {
        const sum = getStaffLeaveSummary(principalSelectedStaff);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 print:hidden">
            <div className="w-full max-w-2xl bg-white rounded-2xl border-2 border-[#0F2547] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="bg-[#0F2547] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#C59B27] shrink-0">
                <div>
                  <p className="text-[11px] font-semibold text-[#E8D5A3] uppercase tracking-wider">
                    Employee Leave Record • Hindu College, Amritsar
                  </p>
                  <h3 className="text-base font-bold">{principalSelectedStaff.name}</h3>
                  <p className="text-xs text-slate-200">
                    {principalSelectedStaff.designation} • {principalSelectedStaff.department}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrincipalSelectedStaff(null)}
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-[#0F2547]">Casual Leave Balance</p>
                      <p className="text-[10px] text-slate-500">
                        Station Leave & Half Day (0.5) isi se cut hoti hain
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-[#0F2547]">
                        {formatDays(sum.remainingCL)}
                        <span className="text-xs font-normal text-slate-400"> / {formatDays(sum.totalCL)}</span>
                      </p>
                      <p className="text-[10px] text-amber-700 font-semibold">Used: {formatDays(sum.usedCL)}</p>
                    </div>
                  </div>
                  <div className="bg-rose-50/60 border border-rose-200 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-rose-800">Medical Leave Taken</p>
                      <p className="text-[10px] text-slate-500">Employee dwara feed kiye gaye total din</p>
                    </div>
                    <p className="text-2xl font-bold text-rose-700">
                      {formatDays(sum.medicalUsed)}
                      <span className="text-xs font-normal text-slate-500"> days</span>
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-[#0F2547] uppercase tracking-wider mb-2.5">
                    Leave History — Dates Taken ({principalSelectedStaffHistory.length})
                  </h4>
                  {principalSelectedStaffHistory.length === 0 ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                      Is employee ne abhi tak koi leave nahi li hai.
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                              <th className="py-2.5 px-3 font-semibold">Type</th>
                              <th className="py-2.5 px-3 font-semibold">Dates (Kis Din)</th>
                              <th className="py-2.5 px-3 font-semibold">Days</th>
                              <th className="py-2.5 px-3 font-semibold">Status</th>
                              <th className="py-2.5 px-3 font-semibold">Reason</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {principalSelectedStaffHistory.map((l) => {
                              const days = getLeaveDaysCount(l.startDate, l.endDate, l.leaveType, l.medicalDays);
                              return (
                                <tr key={l.id} className="hover:bg-slate-50">
                                  <td className="py-2.5 px-3 font-semibold text-[#0F2547]">{l.leaveType}</td>
                                  <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                                    {l.startDate}{l.endDate !== l.startDate ? ` to ${l.endDate}` : ''}
                                  </td>
                                  <td className="py-2.5 px-3 font-bold text-amber-700">
                                    {formatDays(days)} {days === 1 ? 'Day' : 'Days'}
                                  </td>
                                  <td className="py-2.5 px-3"><StatusBadge status={l.status} /></td>
                                  <td className="py-2.5 px-3 text-slate-600 max-w-[180px]">{l.reason}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setPrincipalSelectedStaff(null)}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#0F2547] text-white hover:bg-[#163461] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Switch to Principal PIN Modal */}
      {showSwitchPrincipalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 print:hidden">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#0F2547] text-[#C59B27]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F2547]">Principal Access</h3>
                  <p className="text-xs text-slate-500">Enter Principal PIN to switch</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSwitchPrincipalModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSwitchToPrincipal} className="space-y-4">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                required
                placeholder="••••"
                value={switchPrinPin}
                onChange={(e) => {
                  setSwitchPrinPin(e.target.value);
                  setSwitchPrinError('');
                }}
                className="w-full px-4 py-2.5 text-center text-lg tracking-[0.5em] font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
              />
              {switchPrinError && (
                <p className="text-xs font-semibold text-rose-600 text-center">{switchPrinError}</p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowSwitchPrincipalModal(false)}
                  className="flex-1 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-sm font-semibold rounded-lg bg-[#0F2547] text-white hover:bg-[#163461] cursor-pointer"
                >
                  Open Principal View
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Principal "On Leave" Details Modal */}
      {showOnLeaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 print:hidden">
          <div className="w-full max-w-lg bg-white rounded-2xl border-2 border-[#0F2547] shadow-2xl overflow-hidden">
            <div className="bg-[#0F2547] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#C59B27]">
              <div>
                <p className="text-[11px] font-semibold text-[#E8D5A3] uppercase tracking-wider">
                  Staff On Leave • {selectedDate}
                </p>
                <h3 className="text-base font-bold">
                  {onLeaveDetailsList.length} Staff Member{onLeaveDetailsList.length === 1 ? '' : 's'} On Leave
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOnLeaveModal(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 max-h-[420px] overflow-y-auto space-y-3">
              {onLeaveDetailsList.length === 0 ? (
                <div className="text-center py-6 text-sm text-slate-500">
                  Is tareekh ({selectedDate}) ko koi bhi staff member On Leave nahi hai.
                </div>
              ) : (
                onLeaveDetailsList.map((item) => (
                  <div
                    key={item.staffId}
                    className="bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0F2547]">{item.name}</p>
                      <p className="text-xs text-slate-600">
                        {item.designation} • {item.department}
                      </p>
                      <p className="text-[11px] text-amber-800 font-medium mt-1">
                        {item.leaveType} ({item.startDate}
                        {item.endDate !== item.startDate ? ` to ${item.endDate}` : ''})
                      </p>
                    </div>
                    <div className="text-right shrink-0 bg-white border border-amber-300 rounded-lg px-3 py-1.5">
                      <p className="text-lg font-bold text-amber-700 leading-none">{formatDays(item.days)}</p>
                      <p className="text-[10px] font-semibold text-slate-500 uppercase mt-0.5">
                        {item.days === 1 ? 'Day' : 'Days'}
                      </p>
                    </div>
                  </div>
                ))
              )}

              <button
                type="button"
                onClick={() => setShowOnLeaveModal(false)}
                className="w-full mt-2 py-2.5 text-sm font-semibold rounded-lg bg-[#0F2547] text-white hover:bg-[#163461] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Staff Warning -> Operator PIN Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 print:hidden">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6">
            {deleteStep === 'warning' ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-rose-100 text-rose-700">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#0F2547]">
                      {deleteTarget.mode === 'trash' ? 'Move Staff to Trash?' : 'Permanent Delete Warning'}
                    </h3>
                    <p className="text-xs text-slate-500">Please confirm carefully</p>
                  </div>
                </div>
                <p className="text-sm text-slate-700 bg-rose-50/70 border border-rose-200 rounded-xl p-3">
                  {deleteTarget.mode === 'trash'
                    ? `Kya aap "${deleteTarget.staff.name}" ki details ko Trash mein bhejna chahte hain? Zaroorat padne par aap Trash se restore kar sakte hain.`
                    : `Kya aap "${deleteTarget.staff.name}" ko hamesha (permanently) delete karna chahte hain? Yeh wapas restore nahi hoga.`}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    className="flex-1 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteStep('pin')}
                    className="flex-1 py-2.5 text-sm font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Yes, Continue
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmDeleteWithPin} className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-[#0F2547] text-[#C59B27]">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#0F2547]">Operator PIN Required</h3>
                      <p className="text-xs text-slate-500">Confirm with Feeder PIN to delete</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  required
                  placeholder="Enter Operator PIN"
                  value={deletePinInput}
                  onChange={(e) => {
                    setDeletePinInput(e.target.value);
                    setDeletePinError('');
                  }}
                  className="w-full px-4 py-2.5 text-center text-lg tracking-[0.4em] font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                />
                {deletePinError && (
                  <p className="text-xs font-semibold text-rose-600 text-center">{deletePinError}</p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    className="flex-1 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={deletingStaff}
                    className="flex-1 py-2.5 text-sm font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer disabled:opacity-60"
                  >
                    {deletingStaff ? 'Deleting...' : deleteTarget.mode === 'trash' ? 'Move to Trash' : 'Delete Forever'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Staff Login & Leave Balance Card Modal (Screenshot Ready) */}
      {selectedStaffCard && (() => {
        const sum = getStaffLeaveSummary(selectedStaffCard);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 print:hidden">
            <div className="w-full max-w-md bg-white rounded-2xl border-2 border-[#0F2547] shadow-2xl overflow-hidden">
              <div className="bg-[#0F2547] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#C59B27]">
                <div>
                  <p className="text-[11px] font-semibold text-[#E8D5A3] uppercase tracking-wider">
                    Hindu College, Amritsar
                  </p>
                  <h3 className="text-base font-bold">{selectedStaffCard.name}</h3>
                  <p className="text-xs text-slate-200">
                    {selectedStaffCard.designation} • {selectedStaffCard.department}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedStaffCard(null)}
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3 bg-amber-50/70 border border-[#C59B27]/50 rounded-xl p-3.5">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">
                      Login Mobile / ID
                    </p>
                    <p className="text-sm font-bold text-[#0F2547] break-all mt-0.5">
                      {selectedStaffCard.mobile || selectedStaffCard.id}
                    </p>
                  </div>
                  <div className="border-l border-[#C59B27]/40 pl-3">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">
                      4-Digit PIN
                    </p>
                    <p className="text-xl font-bold text-amber-800 tracking-[0.2em] mt-0.5">
                      {selectedStaffCard.pin || '1234'}
                    </p>
                  </div>
                </div>

                {/* Edit Casual Leave Quota (Feeder Control) */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#0F2547]">Set Casual Leave Quota</p>
                    <p className="text-[10px] text-slate-500">Is employee ka saalana CL quota badlein</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      max="365"
                      value={editCasualQuota}
                      onChange={(e) => setEditCasualQuota(e.target.value)}
                      className="w-16 px-2 py-1.5 text-center text-sm font-bold border border-slate-300 rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleUpdateCasualQuota}
                      disabled={savingQuota}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2547] text-white hover:bg-[#163461] cursor-pointer disabled:opacity-60"
                    >
                      {savingQuota ? '...' : 'Save'}
                    </button>
                  </div>
                </div>

                {/* Simplified Current Leave Balance */}
                <div>
                  <p className="text-xs font-bold text-[#0F2547] mb-2">
                    Current Leave Balance
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-3 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-[#0F2547]">Casual Leave</p>
                        <p className="text-[10px] text-slate-500">
                          Used: {formatDays(sum.usedCL)} / {formatDays(sum.totalCL)} • Station Leave & Half Day (0.5) isi se cut hoti hain
                        </p>
                      </div>
                      <span className="text-xl font-bold text-[#0F2547]">
                        {formatDays(sum.remainingCL)}
                      </span>
                    </div>

                    <div className="bg-rose-50/60 border border-rose-200 rounded-lg px-3.5 py-3 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-rose-800">Medical Leave Taken</p>
                        <p className="text-[10px] text-slate-500">
                          Employee khud feed karein ki kitne din ki leni hai
                        </p>
                      </div>
                      <span className="text-xl font-bold text-rose-700">
                        {formatDays(sum.medicalUsed)}
                        <span className="text-[10px] font-normal text-slate-500"> days</span>
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedStaffCard(null)}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#0F2547] text-white hover:bg-[#163461] cursor-pointer"
                >
                  Close Card
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
