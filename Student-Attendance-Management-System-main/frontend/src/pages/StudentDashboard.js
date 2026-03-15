import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Button } from '../components/ui/button';
import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { toast } from 'sonner';
import { LogOut, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';

export default function StudentDashboard({ user, onLogout }) {
  const [attendance, setAttendance] = useState([]);
  const [eligibility, setEligibility] = useState(null);
  const [loading, setLoading] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [attendanceRes, eligibilityRes] = await Promise.all([
        axiosInstance.get('/student/attendance'),
        axiosInstance.get('/student/eligibility')
      ]);

      setAttendance(attendanceRes.data.subjects);
      setEligibility(eligibilityRes.data);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const handleViewHistory = async (subject) => {
    const sId = subject?.subject_id || subject?.id;

    if (!sId) {
      console.error('Missing subject_id in subject object:', subject);
      toast.error('Error: Could not find Subject ID');
      return;
    }

    setSelectedSubject(subject);
    setAttendanceHistory([]);
    setHistoryError('');

    try {
      const res = await axiosInstance.get(
        `/student/attendance/${encodeURIComponent(String(sId))}/history`
      );

      setAttendanceHistory(Array.isArray(res.data?.history) ? res.data.history : []);
      setHistoryOpen(true);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      console.error('Attendance history fetch failed:', err?.response?.data || err);
      setAttendanceHistory([]);
      setHistoryError(typeof detail === 'string' ? detail : 'Could not load attendance history.');
      setHistoryOpen(true);
    }
  };


  const overallPercentage = attendance.length > 0
    ? (attendance.reduce((sum, s) => sum + s.percentage, 0) / attendance.length).toFixed(2)
    : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900" data-testid="student-dashboard-title">Student Portal</h1>
            <p className="text-sm text-gray-500">{user.name} ({user.college_id})</p>
          </div>
          <button onClick={onLogout} className="btn-secondary" data-testid="logout-button">
            <LogOut className="w-4 h-4 mr-2 inline" />
            Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card data-testid="overall-attendance-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-500">Overall Attendance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">{overallPercentage}%</div>
            </CardContent>
          </Card>

          <Card data-testid="eligible-subjects-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-500">Eligible Subjects</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">
                {eligibility?.eligible_subjects || 0}/{eligibility?.total_subjects || 0}
              </div>
            </CardContent>
          </Card>

          <Card data-testid="exam-eligibility-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-500">Exam Eligibility</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center">
                {eligibility?.overall_eligible ? (
                  <>
                    <CheckCircle className="w-8 h-8 text-green-600 mr-2" />
                    <span className="text-xl font-bold text-green-600">Eligible</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-8 h-8 text-red-600 mr-2" />
                    <span className="text-xl font-bold text-red-600">Not Eligible</span>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Low Attendance Alert */}
        {attendance.some(s => s.percentage < 75) && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6 rounded-r-lg" data-testid="low-attendance-alert">
            <div className="flex items-start">
              <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5 mr-3" />
              <div>
                <h3 className="text-sm font-medium text-yellow-800">Low Attendance Warning</h3>
                <p className="text-sm text-yellow-700 mt-1">
                  You have subjects with attendance below 75%. Please attend classes regularly to maintain eligibility.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Attendance Table */}
        <Card>
          <CardHeader>
            <CardTitle>Subject-wise Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            {attendance.length === 0 ? (
              <p className="text-center text-gray-500 py-8">No attendance records found</p>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Subject Code</th>
                      <th>Subject Name</th>
                      <th>Total Classes</th>
                      <th>Attended</th>
                      <th>Percentage</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendance.map((subject) => (
                      <tr key={subject.subject_id} data-testid={`subject-row-${subject.subject_code}`}>
                        <td><span className="badge badge-info">{subject.subject_code}</span></td>
                        <td>
                          <button
                            onClick={() => handleViewHistory(subject)}
                            className="text-blue-600 hover:underline font-medium text-left"
                            title="Click to view detailed history"
                          >
                            {subject.subject_name}
                          </button>
                        </td>
                        <td>{subject.total_classes}</td>
                        <td>{subject.attended}</td>
                        <td>
                          <span className={`font-bold ${subject.percentage >= 75 ? 'text-green-600' : 'text-red-600'}`}>
                            {subject.percentage}%
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${subject.eligible ? 'badge-success' : 'badge-danger'}`}>
                            {subject.eligible ? 'Eligible' : 'Not Eligible'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Info Section */}
        <Card className="mt-6">
          <CardContent className="pt-6">
            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="font-semibold text-blue-900 mb-2">Attendance Policy</h3>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• Minimum 75% attendance required for exam eligibility</li>
                <li>• Attend classes regularly to maintain good standing</li>
                <li>• Contact faculty for any attendance-related queries</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-2xl bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold border-b pb-2">
              {selectedSubject?.subject_name} - Attendance History
            </DialogTitle>
          </DialogHeader>
          {historyError && (
            <div className="mx-1 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {historyError}
            </div>
          )}

          <div className="max-h-[400px] overflow-y-auto my-4">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-100">
                <tr>
                  <th className="p-3 text-left">Date</th>
                  <th className="p-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {attendanceHistory.length === 0 ? (
                  <tr>
                    <td className="p-3 text-gray-500" colSpan={2}>No attendance history found for this subject.</td>
                  </tr>
                ) : (
                  attendanceHistory.map((record, i) => (
                    <tr key={i} className="border-b hover:bg-gray-50">
                      <td className="p-3">
                        {record?.date ? new Date(record.date).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="p-3 font-semibold">
                        <span className={
                          record.status === 'present'
                            ? 'text-green-600'
                            : record.status === 'on_duty'
                              ? 'text-amber-600'
                              : 'text-red-600'
                        }>
                          {(record.status || 'absent').replace('_', ' ').toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex gap-3">
            <Button onClick={() => window.print()} className="flex-1 bg-blue-600">
              Download / Print PDF
            </Button>
            <Button variant="outline" onClick={() => setHistoryOpen(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
