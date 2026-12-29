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
  RefreshCw,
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

const generateRandomPin = () => String(Math.floor(1000 + Math.random() * 9000));

const SEED_STAFF = [
  { id: 'staff-1', mobile: '9876543210', pin: '4821', name: 'Dr. J. P. Singh', designation: 'Professor & HOD', department: 'Teaching', staffType: 'Permanent', subject: 'Commerce', casualQuota: 12 },
  { id: 'staff-2', mobile: '9876543211', pin: '7392', name: 'Prof. Sanjay Khanna', designation: 'Associate Professor', department: 'Teaching', staffType: 'Permanent', subject: 'Economics', casualQuota: 12 },
  { id: 'staff-3', mobile: '9876543212', pin: '6154', name: 'Ritu Jaitley', designation: 'Assistant Professor', department: 'Teaching', staffType: 'Permanent', subject: 'English Literature', casualQuota: 12 },
  { id: 'staff-4', mobile: '9876543213', pin: '2948', name: 'Dr. Meenakshi Sharma', designation: 'Associate Professor', department: 'Teaching', staffType: 'Permanent', subject: 'Computer Science', casualQuota: 12 },
  { id: 'staff-5', mobile: '9876543214', pin: '8537', name: 'Lalit Sharma', designation: 'Office Superintendent', department: 'Admin', staffType: 'Permanent', subject: 'Administration', casualQuota: 12 },
  { id: 'staff-6', mobile: '9876543215', pin: '3719', name: 'Joginder Sharma', designation: 'Senior Clerk', department: 'Non-Teaching', staffType: 'Permanent', subject: 'Accounts', casualQuota: 12 },
  { id: 'staff-7', mobile: '9876543216', pin: '5284', name: 'Harpreet Kaur', designation: 'Lab Assistant', department: 'Lab Staff', staffType: 'Permanent', subject: 'Physics Lab', casualQuota: 12 },
  { id: 'staff-8', mobile: '9876543217', pin: '9163', name: 'Rajesh Verma', designation: 'Lab Technician', department: 'Lab Staff', staffType: 'Contractual', subject: 'Chemistry Lab', casualQuota: 12 },
  { id: 'staff-9', mobile: '9876543218', pin: '1472', name: 'Sunita Rani', designation: 'Library Restorer', department: 'Non-Teaching', staffType: 'Permanent', subject: 'Central Library', casualQuota: 12 },
  { id: 'staff-10', mobile: '9876543219', pin: '6825', name: 'Vikramjit Singh', designation: 'Data Entry Operator', department: 'Admin', staffType: 'Contractual', subject: 'Principal Office', casualQuota: 12 },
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

  // Employee Login State (Mobile Number + 4-digit PIN)
  const [empMobileInput, setEmpMobileInput] = useState('');
  const [empPinInput, setEmpPinInput] = useState('');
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

  const getStaffLeaveBalance = (staffObj) => {
    const staffId = typeof staffObj === 'object' ? staffObj?.id : staffObj;
    const customCL =
      typeof staffObj === 'object' && staffObj?.casualQuota !== undefined
        ? Number(staffObj.casualQuota)
        : staffList.find((s) => s.id === staffId)?.casualQuota;

    const balance = {};
    Object.keys(DEFAULT_LEAVE_QUOTA).forEach((type) => {
      const total =
        type === 'Casual Leave' && customCL !== undefined && !Number.isNaN(customCL)
          ? Number(customCL)
          : DEFAULT_LEAVE_QUOTA[type];
      balance[type] = {
        total,
        used: 0,
        remaining: total,
      };
    });

    if (!staffId) return balance;

    leaveRequests.forEach((l) => {
      if (l.staffId === staffId && l.status === 'Approved') {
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
        (s.mobile || '').toLowerCase().includes(q) ||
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
    return getStaffLeaveBalance(loggedInEmployee);
  }, [leaveRequests, loggedInEmployee, staffList]);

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

  // --- Employee Login (Mobile Number + 4-Digit PIN) ---
  const handleEmployeeLogin = (e) => {
    e.preventDefault();
    const enteredMobile = empMobileInput.trim();
    const enteredPin = empPinInput.trim();

    const found = staffList.find((s) => {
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
  };

  const handleEmployeeLogout = () => {
    setLoggedInEmployee(null);
    setEmpMobileInput('');
    setEmpPinInput('');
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
    const duplicate = staffList.find(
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
        casualQuota: Number(staffForm.casualQuota) || 12,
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
    const rows = staffList.map((s) => {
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

            <div className="flex flex-wrap items-center bg-[#091830] p-1 rounded-xl border border-white/10 self-start md:self-auto print:hidden gap-1">
              <button
                onClick={() => setRole('operator')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  role === 'operator'
                    ? 'bg-[#C59B27] text-[#0F2547] shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <UserCog className="w-4 h-4" />
                <span>Data Feeder</span>
              </button>
              <button
                onClick={() => setRole('employee')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  role === 'employee'
                    ? 'bg-[#C59B27] text-[#0F2547] shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Employee</span>
              </button>
              <button
                onClick={handleOpenPrincipal}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  role === 'principal'
                    ? 'bg-[#C59B27] text-[#0F2547] shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Principal</span>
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

        {loading && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Syncing live data from Firebase...
          </div>
        )}

        {/* --- OPERATOR / DATA FEEDER VIEW --- */}
        {!loading && role === 'operator' && (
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
                  Entries submitted here are immediately sent live to Dr. Rakesh Kumar (Principal) for approval.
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
                      {staffList.map((s) => (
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
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date *</label>
                      <input
                        type="date"
                        required
                        value={leaveForm.startDate}
                        onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                      />
                    </div>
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
                        <th className="py-3 px-4 font-semibold">Reason</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold">Principal Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {leaveRequests.map((l) => (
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
                          <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">{l.reason}</td>
                          <td className="py-3.5 px-4"><StatusBadge status={l.status} /></td>
                          <td className="py-3.5 px-4 text-xs text-slate-600 italic">{l.remarks || 'Awaiting review'}</td>
                        </tr>
                      ))}
                      {leaveRequests.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-sm text-slate-500">No leave entries submitted yet.</td>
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
                  <p className="text-xs text-slate-500 mb-4">Set Mobile Number and 4-digit random PIN for employee login.</p>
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
                  <div className="p-4 border-b border-slate-200 bg-slate-50/60">
                    <h3 className="text-sm font-bold text-[#0F2547]">Staff Directory ({staffList.length})</h3>
                  </div>
                  <div className="overflow-x-auto max-h-[460px]">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-slate-50">
                        <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                          <th className="py-2.5 px-4 font-semibold">Mobile / ID</th>
                          <th className="py-2.5 px-4 font-semibold">PIN</th>
                          <th className="py-2.5 px-4 font-semibold">Name</th>
                          <th className="py-2.5 px-4 font-semibold">Department</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {staffList.map((s) => (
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
                                  setEditCasualQuota(String(s.casualQuota ?? DEFAULT_LEAVE_QUOTA['Casual Leave']));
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

        {/* --- EMPLOYEE SELF-SERVICE VIEW --- */}
        {!loading && role === 'employee' && (
          <div className="space-y-6">
            {!loggedInEmployee ? (
              <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mt-4">
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-2.5 rounded-xl bg-[#0F2547] text-[#C59B27]">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#0F2547]">Employee Login</h2>
                    <p className="text-xs text-slate-500">Apna Mobile Number aur 4-Digit PIN daalein</p>
                  </div>
                </div>
                <form onSubmit={handleEmployeeLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                    <input
                      type="text"
                      required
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
              </div>
            ) : (
              <>
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">
                      Mobile: {loggedInEmployee.mobile || loggedInEmployee.id} • {loggedInEmployee.department}
                    </p>
                    <h2 className="text-lg font-bold text-[#0F2547]">{loggedInEmployee.name}</h2>
                    <p className="text-xs text-slate-600">{loggedInEmployee.designation}</p>
                  </div>
                  <button
                    onClick={handleEmployeeLogout}
                    className="flex items-center gap-1.5 self-start sm:self-auto px-4 py-2 text-xs font-semibold rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Logout
                  </button>
                </div>

                {/* Remaining Leave Balance Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {Object.keys(myLeaveBalance).map((type) => (
                    <div key={type} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                      <p className="text-xs font-semibold text-slate-500">{type}</p>
                      <p className="text-2xl font-bold text-[#0F2547] mt-1">
                        {myLeaveBalance[type].remaining}
                        <span className="text-xs font-normal text-slate-400"> / {myLeaveBalance[type].total} left</span>
                      </p>
                      <p className="text-[11px] text-amber-700 mt-1">Used: {myLeaveBalance[type].used}</p>
                    </div>
                  ))}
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
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date *</label>
                          <input
                            type="date"
                            required
                            value={empLeaveForm.startDate}
                            onChange={(e) => setEmpLeaveForm({ ...empLeaveForm, startDate: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                          />
                        </div>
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
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Principal Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {myLeaveHistory.map((l) => (
                            <tr key={l.id}>
                              <td className="py-3 px-4 font-semibold text-[#0F2547]">{l.leaveType}</td>
                              <td className="py-3 px-4 text-xs text-slate-600">
                                {l.startDate}{l.endDate !== l.startDate ? ` to ${l.endDate}` : ''}
                              </td>
                              <td className="py-3 px-4"><StatusBadge status={l.status} /></td>
                              <td className="py-3 px-4 text-xs text-slate-500 italic">{l.remarks || 'Pending'}</td>
                            </tr>
                          ))}
                          {myLeaveHistory.length === 0 && (
                            <tr>
                              <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                                Abhi tak koi leave apply nahi ki gayi hai.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* --- PRINCIPAL VIEW --- */}
        {!loading && role === 'principal' && (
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
              <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-amber-800 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">On Leave</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-bold text-amber-700">{kpiStats.onLeave}</div>
              </div>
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
                  {pendingQueue.map((leave) => (
                    <div key={leave.id} className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#0F2547] text-sm">{leave.staffName}</span>
                          <DeptBadge dept={leave.department} />
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">{leave.leaveType}</span>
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
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-slate-50/60">
                <div>
                  <h2 className="text-base font-bold text-[#0F2547]">Daily Attendance Overview</h2>
                  <p className="text-xs text-slate-500">Showing staff status for {selectedDate}</p>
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
                          <td className="py-3 px-4 font-semibold text-sm text-[#0F2547]">{s.name}</td>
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

      {/* Principal PIN Lock Modal */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 print:hidden">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#0F2547] text-[#C59B27]">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F2547]">Principal Access</h3>
                  <p className="text-xs text-slate-500">Enter 4-digit PIN to continue</p>
                </div>
              </div>
              <button
                onClick={() => setShowPinModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleVerifyPin} className="space-y-4">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                placeholder="Enter PIN"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                className="w-full px-4 py-2.5 text-center text-lg tracking-[0.4em] font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
              />
              {pinError && (
                <p className="text-xs font-semibold text-rose-600 text-center">{pinError}</p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="flex-1 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-sm font-semibold rounded-lg bg-[#0F2547] text-white hover:bg-[#163461] cursor-pointer"
                >
                  Unlock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Staff Login & Leave Balance Card Modal (Screenshot Ready) */}
      {selectedStaffCard && (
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

              <div>
                <p className="text-xs font-bold text-[#0F2547] mb-2">
                  Current Leave Balance
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(getStaffLeaveBalance(selectedStaffCard)).map(
                    ([type, info]) => (
                      <div
                        key={type}
                        className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between"
                      >
                        <div>
                          <p className="text-[11px] font-semibold text-slate-600">
                            {type}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            Used: {info.used} / {info.total}
                          </p>
                        </div>
                        <span className="text-base font-bold text-[#0F2547]">
                          {info.remaining}
                        </span>
                      </div>
                    )
                  )}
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
      )}
    </div>
  );
}
