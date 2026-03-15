import { useState, useEffect } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { axiosInstance } from '../App';
import { toast } from 'sonner';
import { LayoutDashboard, ClipboardCheck, BarChart3, Mail, LogOut } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';

const ATTENDANCE_STATUS_OPTIONS = ['present', 'absent', 'on_duty'];

const getStatusStyles = (status) => {
  if (status === 'present') return 'bg-green-100 text-green-700';
  if (status === 'on_duty') return 'bg-amber-100 text-amber-700';
  return 'bg-red-100 text-red-700';
};

const getStatusLabel = (status) => {
  if (status === 'on_duty') return 'On Duty';
  return status === 'present' ? 'Present' : 'Absent';
};

const getSubjectContext = (subject, coursesById, departmentsById) => {
  if (!subject) return '';
  const course = coursesById[subject.course_id];
  if (!course) return '';
  const department = departmentsById[course.department_id];

  if (department?.name && course?.name) {
    return `${department.name} - ${course.name}`;
  }
  return course?.name || department?.name || '';
};

const getSubjectOptionLabel = (subject, coursesById, departmentsById) => {
  const context = getSubjectContext(subject, coursesById, departmentsById);
  const base = `${subject.name} (${subject.code})`;
  return context ? `${base} - ${context}` : base;
};

const getSubjectCourseYearLabel = (subject, coursesById) => {
  const course = coursesById[subject.course_id];
  const courseName = course?.name || 'Unknown Course';
  const year = course?.year ?? '-';
  return `${subject.code} - ${subject.name} (${courseName} - Year ${year})`;
};

function Sidebar({ user, onLogout }) {
  const location = useLocation();

  const navItems = [
    { path: '/faculty', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/faculty/attendance', label: 'Mark Attendance', icon: ClipboardCheck },
    { path: '/faculty/reports', label: 'Reports', icon: BarChart3 },
  ];

  return (
    <div className="sidebar">
      <div className="mb-8">
        <h2 className="text-xl font-bold text-gray-900">Faculty Panel</h2>
        <p className="text-sm text-gray-500 mt-1">{user.name}</p>
      </div>

      <nav>
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
            data-testid={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
          >
            <item.icon className="w-5 h-5 mr-3" />
            {item.label}
          </Link>
        ))}
      </nav>

      <button onClick={onLogout} className="nav-item mt-8 w-full" data-testid="logout-button">
        <LogOut className="w-5 h-5 mr-3" />
        Logout
      </button>
    </div>
  );
}

function Dashboard() {
  const [subjects, setSubjects] = useState([]);
  const [sessionSubjectsById, setSessionSubjectsById] = useState({});
  const [sessions, setSessions] = useState([]);
  const [sessionReportOpen, setSessionReportOpen] = useState(false);
  const [sessionReportLoading, setSessionReportLoading] = useState(false);
  const [sessionReportError, setSessionReportError] = useState('');
  const [selectedSessionReport, setSelectedSessionReport] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [subjectsRes, sessionsRes, meRes] = await Promise.all([
        axiosInstance.get('/admin/subjects'),
        axiosInstance.get('/faculty/sessions'),
        axiosInstance.get('/auth/me')
      ]);
      
      const mySubjects = subjectsRes.data.filter((s) => s.faculty_id === meRes.data.id);
      const subjectMap = {};
      subjectsRes.data.forEach((subject) => {
        subjectMap[subject.id] = subject;
      });

      setSubjects(mySubjects);
      setSessionSubjectsById(subjectMap);
      setSessions(sessionsRes.data);
    } catch (error) {
      toast.error('Failed to load data');
    }
  };

  const getSessionStatusClasses = (statusValue) => {
    if (statusValue === 'present') return 'text-green-700';
    if (statusValue === 'on_duty') return 'text-amber-700';
    if (statusValue === 'absent') return 'text-red-700';
    return 'text-gray-600';
  };

  const formatSessionStatus = (statusValue) => {
    if (!statusValue) return 'N/A';
    return statusValue.replace('_', ' ').toUpperCase();
  };

  const handleViewSessionReport = async (session) => {
    setSessionReportOpen(true);
    setSessionReportLoading(true);
    setSessionReportError('');
    setSelectedSessionReport(null);

    try {
      const response = await axiosInstance.get(`/faculty/sessions/${session.id}/report`);
      setSelectedSessionReport(response.data);
    } catch (error) {
      setSessionReportError(error.response?.data?.detail || 'Failed to load session attendance report');
    } finally {
      setSessionReportLoading(false);
    }
  };

  const downloadSessionReportCsv = () => {
    const students = selectedSessionReport?.students || [];
    if (!selectedSessionReport || students.length === 0) {
      toast.error('No data available to download');
      return;
    }

    const header = ['College ID', 'Student Name', 'Email', 'Status', 'Marked At'];
    const rows = students.map((student) => ([
      student.college_id || '',
      student.student_name || '',
      student.email || '',
      (student.status || '').replace('_', ' ').toUpperCase(),
      student.marked_at || '',
    ]));

    const csvContent = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const subjectCode = selectedSessionReport.subject?.code || 'subject';
    const date = selectedSessionReport.session?.date || 'date';
    link.download = `attendance-${subjectCode}-${date}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-8" data-testid="faculty-dashboard-title">Faculty Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <Card data-testid="assigned-subjects-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-500">Assigned Subjects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{subjects.length}</div>
          </CardContent>
        </Card>

        <Card data-testid="total-sessions-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-500">Total Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{sessions.length}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No sessions yet</p>
          ) : (
            <div className="space-y-3">
              {sessions.slice(0, 10).map((session) => {
                const subjectName = sessionSubjectsById[session.subject_id]?.name || 'Unknown Subject';
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => handleViewSessionReport(session)}
                    className="w-full text-left flex justify-between items-center p-3 bg-gray-50 rounded-lg hover:bg-blue-50 transition-colors"
                    data-testid={`session-${session.id}`}
                    title="View class attendance report"
                  >
                    <div>
                      <p className="font-medium">{subjectName}</p>
                      <p className="text-sm text-gray-500">{new Date(session.date).toLocaleDateString()}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      <Dialog open={sessionReportOpen} onOpenChange={setSessionReportOpen}>
        <DialogContent className="max-w-4xl bg-white">
          <DialogHeader>
            <DialogTitle>
              {selectedSessionReport?.subject?.name || 'Class'} - Session Attendance
            </DialogTitle>
          </DialogHeader>

          {sessionReportError && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {sessionReportError}
            </div>
          )}

          {selectedSessionReport && (
            <div className="flex justify-between items-center text-sm text-gray-600">
              <div>
                Date: {selectedSessionReport.session?.date ? new Date(selectedSessionReport.session.date).toLocaleDateString() : 'N/A'}
              </div>
              <Button variant="outline" onClick={downloadSessionReportCsv}>
                Download CSV
              </Button>
            </div>
          )}

          <div className="max-h-[460px] overflow-y-auto">
            {sessionReportLoading ? (
              <p className="text-sm text-gray-500 py-4">Loading session report...</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-100">
                  <tr>
                    <th className="p-3 text-left">College ID</th>
                    <th className="p-3 text-left">Student Name</th>
                    <th className="p-3 text-left">Email</th>
                    <th className="p-3 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedSessionReport?.students || []).length === 0 ? (
                    <tr>
                      <td className="p-3 text-gray-500" colSpan={4}>No attendance data found for this session.</td>
                    </tr>
                  ) : (
                    (selectedSessionReport?.students || []).map((student) => (
                      <tr key={student.student_id} className="border-b">
                        <td className="p-3">{student.college_id}</td>
                        <td className="p-3">{student.student_name}</td>
                        <td className="p-3">{student.email}</td>
                        <td className={`p-3 font-semibold ${getSessionStatusClasses(student.status)}`}>
                          {formatSessionStatus(student.status)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MarkAttendance() {
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [coursesById, setCoursesById] = useState({});
  const [students, setStudents] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [sessionId, setSessionId] = useState('');
  const [attendance, setAttendance] = useState({});
  const [loading, setLoading] = useState(false);
  const [selectedCourseContext, setSelectedCourseContext] = useState(null);
  const [selectedSubjectMeta, setSelectedSubjectMeta] = useState(null);

  useEffect(() => {
    loadSubjects();
  }, []);

  const loadSubjects = async () => {
    try {
      const [subjectsRes, coursesRes, meRes] = await Promise.all([
        axiosInstance.get('/admin/subjects'),
        axiosInstance.get('/admin/courses'),
        axiosInstance.get('/auth/me')
      ]);
      const mySubjects = subjectsRes.data.filter((s) => s.faculty_id === meRes.data.id);
      const coursesMap = {};
      coursesRes.data.forEach((course) => {
        coursesMap[course.id] = course;
      });
      setSubjects(mySubjects);
      setCoursesById(coursesMap);
    } catch (error) {
      toast.error('Failed to load subjects');
    }
  };

  const loadStudents = async (subjectId) => {
    try {
      const response = await axiosInstance.get(`/faculty/students-by-subject/${encodeURIComponent(subjectId)}`);
      const payload = response.data || {};
      const subjectStudents = Array.isArray(payload.students) ? payload.students : [];
      setStudents(subjectStudents);
      setSelectedCourseContext(payload.course || null);
      setSelectedSubjectMeta(payload.subject || null);

      const initialAttendance = {};
      subjectStudents.forEach(student => {
        initialAttendance[student.id] = 'present';
      });
      setAttendance(initialAttendance);
    } catch (error) {
      setSelectedCourseContext(null);
      setSelectedSubjectMeta(null);
      toast.error('Failed to load students');
    }
  };

  useEffect(() => {
    setSessionId('');
    setStudents([]);
    setAttendance({});
    setSelectedCourseContext(null);
    setSelectedSubjectMeta(null);

    if (!selectedSubject) return;
    loadStudents(selectedSubject);
  }, [selectedSubject]);

  const handleSubjectChange = (subjectId) => {
    setSelectedSubject(subjectId);
  };

  const createSession = async () => {
    if (!selectedSubject || !date) {
      toast.error('Please select subject and date');
      return;
    }

    try {
      const response = await axiosInstance.post('/faculty/sessions', {
        subject_id: selectedSubject,
        date: date
      });
      setSessionId(response.data.id);
      toast.success('Session created successfully');
    } catch (error) {
      toast.error('Failed to create session');
    }
  };

  const handleSubmitAttendance = async () => {
    if (!sessionId) {
      await createSession();
      return;
    }

    setLoading(true);
    try {
      const promises = students.map(student => 
        axiosInstance.post('/faculty/attendance', {
          session_id: sessionId,
          student_id: student.id,
          subject_id: selectedSubject,
          status: attendance[student.id]
        })
      );

      await Promise.all(promises);
      toast.success('Attendance marked successfully');
      
      // Reset
      setSelectedSubject('');
      setStudents([]);
      setSessionId('');
      setAttendance({});
      setSelectedCourseContext(null);
      setSelectedSubjectMeta(null);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to mark attendance');
    } finally {
      setLoading(false);
    }
  };

  const updateAttendanceStatus = (studentId, value) => {
    setAttendance(prev => ({
      ...prev,
      [studentId]: value
    }));
  };

  // helper used by the "select all" controls. sets every student currently loaded to
  // the given status value (present/absent/on_duty).
  const setAllStatus = (status) => {
    const newState = {};
    students.forEach((s) => {
      newState[s.id] = status;
    });
    setAttendance(newState);
  };

  const selectedSubjectData = subjects.find((subject) => subject.id === selectedSubject);
  const selectedSubjectDisplayName = selectedSubjectMeta?.name || selectedSubjectData?.name;

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-8" data-testid="mark-attendance-title">Mark Attendance</h1>

      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Select Subject</Label>
              <Select value={selectedSubject} onValueChange={handleSubjectChange}>
                <SelectTrigger data-testid="subject-select">
                  <SelectValue placeholder="Choose a subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((subject) => (
                    <SelectItem key={subject.id} value={subject.id}>
                      {getSubjectCourseYearLabel(subject, coursesById)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {subjects.length === 0 && (
                <p className="text-sm text-gray-500 mt-2">No subjects are assigned to your account yet.</p>
              )}
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="date-input" />
            </div>
          </div>
        </CardContent>
      </Card>

      {students.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Students List</CardTitle>
              {selectedCourseContext && selectedSubjectDisplayName && (
                <p className="text-sm text-gray-500 mt-1" data-testid="marking-context-header">
                  Marking Attendance for: {selectedSubjectDisplayName} | {selectedCourseContext.name} - Year {selectedCourseContext.year}
                </p>
              )}

              {/* select‑all controls: quickly mark every student with one click */}
              {students.length > 0 && (
                <div className="mt-2 space-x-2" data-testid="select-all-controls">
                  <Button size="sm" variant="outline" onClick={() => setAllStatus('present')}>
                    All Present
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setAllStatus('absent')}>
                    All Absent
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setAllStatus('on_duty')}>
                    All On Duty
                  </Button>
                </div>
              )}
            </div>
            <Button onClick={handleSubmitAttendance} disabled={loading} data-testid="submit-attendance-button">
              {loading ? 'Submitting...' : 'Submit Attendance'}
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {students.map((student) => (
                <div key={student.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg" data-testid={`student-${student.college_id}`}>
                  <div>
                    <p className="font-medium">{student.name}</p>
                    <p className="text-sm text-gray-500">{student.college_id}</p>
                  </div>
                  <button
                    onClick={() => {
                      const currentStatus = attendance[student.id] || 'present';
                      const currentIndex = ATTENDANCE_STATUS_OPTIONS.indexOf(currentStatus);
                      const nextIndex = (currentIndex + 1) % ATTENDANCE_STATUS_OPTIONS.length;
                      updateAttendanceStatus(student.id, ATTENDANCE_STATUS_OPTIONS[nextIndex]);
                    }}
                    className={`px-4 py-2 rounded-lg font-medium ${getStatusStyles(attendance[student.id])}`}
                    data-testid={`toggle-${student.college_id}`}
                  >
                    {getStatusLabel(attendance[student.id])}
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Reports() {
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [coursesById, setCoursesById] = useState({});
  const [departmentsById, setDepartmentsById] = useState({});
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentHistory, setStudentHistory] = useState([]);

  useEffect(() => {
    loadSubjects();
  }, []);

  const loadSubjects = async () => {
    try {
      const [subjectsRes, coursesRes, departmentsRes, meRes] = await Promise.all([
        axiosInstance.get('/admin/subjects'),
        axiosInstance.get('/admin/courses'),
        axiosInstance.get('/admin/departments'),
        axiosInstance.get('/auth/me')
      ]);
      const mySubjects = subjectsRes.data.filter((s) => s.faculty_id === meRes.data.id);
      const coursesMap = {};
      coursesRes.data.forEach((course) => {
        coursesMap[course.id] = course;
      });
      const departmentsMap = {};
      departmentsRes.data.forEach((department) => {
        departmentsMap[department.id] = department;
      });
      setSubjects(mySubjects);
      setCoursesById(coursesMap);
      setDepartmentsById(departmentsMap);
    } catch (error) {
      toast.error('Failed to load subjects');
    }
  };

  const loadReport = async (subjectId) => {
    setLoading(true);
    try {
      const response = await axiosInstance.get(`/faculty/reports/${subjectId}`);
      setReport(response.data);
    } catch (error) {
      toast.error('Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setReport(null);
    setStudentHistory([]);
    setSelectedStudent(null);
    setHistoryError('');
    setHistoryOpen(false);

    if (!selectedSubject) return;
    loadReport(selectedSubject);
  }, [selectedSubject]);

  const handleSubjectChange = (subjectId) => {
    setSelectedSubject(subjectId);
  };

  const handleSendAlerts = async () => {
    if (!selectedSubject) return;

    try {
      const response = await axiosInstance.post(`/faculty/send-alerts/${selectedSubject}`);
      toast.success(response.data.message);
    } catch (error) {
      toast.error('Failed to send alerts');
    }
  };

  const getHistoryStatusClass = (statusValue) => {
    if (statusValue === 'present') return 'text-green-600';
    if (statusValue === 'on_duty') return 'text-amber-600';
    return 'text-red-600';
  };

  const openStudentHistory = async (student) => {
    if (!selectedSubject) return;
    setSelectedStudent(student);
    setStudentHistory([]);
    setHistoryError('');
    setHistoryLoading(true);
    setHistoryOpen(true);

    try {
      const response = await axiosInstance.get(
        `/faculty/students/${student.student_id}/history?subject_id=${encodeURIComponent(selectedSubject)}`
      );
      setStudentHistory(Array.isArray(response.data?.history) ? response.data.history : []);
    } catch (error) {
      const detail = error.response?.data?.detail;
      setHistoryError(detail || 'Failed to load student attendance history');
    } finally {
      setHistoryLoading(false);
    }
  };

  const selectedSubjectData = subjects.find((subject) => subject.id === selectedSubject);
  const selectedSubjectContext = getSubjectContext(selectedSubjectData, coursesById, departmentsById);

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900" data-testid="reports-title">Attendance Reports</h1>
        {report && (
          <Button onClick={handleSendAlerts} data-testid="send-alerts-button">
            <Mail className="w-4 h-4 mr-2" />
            Send Low Attendance Alerts
          </Button>
        )}
      </div>

      <Card className="mb-6">
        <CardContent className="pt-6">
          <Label>Select Subject</Label>
          <Select value={selectedSubject} onValueChange={handleSubjectChange}>
            <SelectTrigger data-testid="report-subject-select">
              <SelectValue placeholder="Choose a subject" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((subject) => (
                <SelectItem key={subject.id} value={subject.id}>
                  {getSubjectOptionLabel(subject, coursesById, departmentsById)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {subjects.length === 0 && (
            <p className="text-sm text-gray-500 mt-2">No subjects are assigned to your account yet.</p>
          )}
          {selectedSubjectContext && (
            <p className="text-sm text-gray-500 mt-2" data-testid="report-subject-context">
              {selectedSubjectData?.name} - {selectedSubjectContext}
            </p>
          )}
        </CardContent>
      </Card>

      {loading && <div className="text-center py-8">Loading report...</div>}

      {report && !loading && (
        <Card>
          <CardHeader>
            <CardTitle>{report.subject.name} - Attendance Report</CardTitle>
            <p className="text-sm text-gray-500 mt-2">Total Classes: {report.total_classes}</p>
          </CardHeader>
          <CardContent>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>College ID</th>
                    <th>Student Name</th>
                    <th>Total Classes</th>
                    <th>Attended</th>
                    <th>Percentage</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {report.students.map((student) => (
                    <tr key={student.student_id} data-testid={`report-row-${student.college_id}`}>
                      <td><span className="badge badge-info">{student.college_id}</span></td>
                      <td>
                        <button
                          onClick={() => openStudentHistory(student)}
                          className="text-blue-600 hover:underline font-medium text-left"
                          data-testid={`student-history-${student.college_id}`}
                        >
                          {student.student_name}
                        </button>
                      </td>
                      <td>{student.total_classes}</td>
                      <td>{student.attended}</td>
                      <td>
                        <span className={`font-bold ${student.percentage >= 75 ? 'text-green-600' : 'text-red-600'}`}>
                          {student.percentage}%
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${student.eligible ? 'badge-success' : 'badge-danger'}`}>
                          {student.eligible ? 'Eligible' : 'Not Eligible'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-2xl bg-white">
          <DialogHeader>
            <DialogTitle>
              {selectedStudent?.student_name || 'Student'} - Attendance History
            </DialogTitle>
          </DialogHeader>

          {historyError && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {historyError}
            </div>
          )}

          <div className="max-h-[420px] overflow-y-auto my-2">
            {historyLoading ? (
              <p className="text-sm text-gray-500 py-4">Loading history...</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-100">
                  <tr>
                    <th className="p-3 text-left">Date</th>
                    <th className="p-3 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {studentHistory.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="p-3 text-gray-500">No attendance history found.</td>
                    </tr>
                  ) : (
                    studentHistory.map((record) => (
                      <tr key={record.id || `${record.date}-${record.status}`} className="border-b">
                        <td className="p-3">
                          {record?.date ? new Date(record.date).toLocaleDateString() : 'N/A'}
                        </td>
                        <td className={`p-3 font-semibold ${getHistoryStatusClass(record.status)}`}>
                          {(record.status || 'absent').replace('_', ' ').toUpperCase()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function FacultyDashboard({ user, onLogout }) {
  return (
    <div className="dashboard-layout">
      <Sidebar user={user} onLogout={onLogout} />
      <div className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/attendance" element={<MarkAttendance />} />
          <Route path="/reports" element={<Reports />} />
        </Routes>
      </div>
    </div>
  );
}
