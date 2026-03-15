import { useState, useEffect } from 'react';
import { Routes, Route, Link, useLocation, useParams } from 'react-router-dom';
import { axiosInstance } from '../App';
import { toast } from 'sonner';
import { LayoutDashboard, Users as UsersIcon, Building2, BookOpen, GraduationCap, LogOut } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';

const normalizeText = (value) => String(value || '').trim().toLowerCase();

function Sidebar({ user, onLogout }) {
  const location = useLocation();

  const navItems = [
    { path: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/admin/departments', label: 'Departments', icon: Building2 },
    { path: '/admin/courses', label: 'Courses', icon: BookOpen },
    { path: '/admin/subjects', label: 'Subjects', icon: GraduationCap },
    { path: '/admin/users', label: 'Users', icon: UsersIcon },
  ];

  return (
    <div className="sidebar">
      <div className="mb-8">
        <h2 className="text-xl font-bold text-gray-900">Admin Panel</h2>
        <p className="text-sm text-gray-500 mt-1">{user.name}</p>
      </div>

      <nav>
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
            data-testid={`nav-${item.label.toLowerCase()}`}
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

function GlobalStudentFinder() {
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFinderData();
  }, []);

  const loadFinderData = async () => {
    setLoading(true);
    try {
      const [usersRes, departmentsRes, coursesRes] = await Promise.all([
        axiosInstance.get('/admin/users'),
        axiosInstance.get('/admin/departments'),
        axiosInstance.get('/admin/courses')
      ]);

      setStudents(usersRes.data.filter((u) => u.role === 'student'));
      setDepartments(departmentsRes.data);
      setCourses(coursesRes.data);
    } catch (error) {
      toast.error('Failed to load student finder');
    } finally {
      setLoading(false);
    }
  };

  const departmentNameMap = departments.reduce((acc, d) => {
    acc[d.id] = d.name;
    return acc;
  }, {});

  const courseMap = courses.reduce((acc, c) => {
    acc[c.id] = c;
    return acc;
  }, {});

  const q = normalizeText(query);
  const filtered = students.filter((student) => {
    if (!q) return false;
    const course = courseMap[student.course_id];
    return (
      normalizeText(student.name).includes(q) ||
      normalizeText(student.college_id).includes(q) ||
      normalizeText(student.email).includes(q) ||
      normalizeText(course?.name).includes(q) ||
      normalizeText(departmentNameMap[student.department_id || course?.department_id]).includes(q) ||
      normalizeText(course?.year).includes(q)
    );
  }).slice(0, 8);

  return (
    <Card className="mb-6">
      <CardContent className="pt-6">
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Label>Find Any Student (Name / ID / Email / Department / Course / Year)</Label>
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., STU2031, CSE, Year 2, Computer Science"
              data-testid="global-student-finder-input"
            />
          </div>
          <Button variant="outline" onClick={loadFinderData}>Refresh</Button>
        </div>

        {loading ? (
          <p className="text-sm text-gray-500 mt-3">Loading student index...</p>
        ) : q && (
          <div className="mt-4 space-y-2">
            {filtered.length === 0 ? (
              <p className="text-sm text-gray-500">No students match this search.</p>
            ) : (
              filtered.map((student) => {
                const course = courseMap[student.course_id];
                const departmentName = departmentNameMap[student.department_id || course?.department_id] || 'Unknown Department';
                return (
                  <div key={student.id} className="flex items-center justify-between rounded-md border bg-gray-50 px-3 py-2">
                    <div>
                      <p className="font-medium text-gray-900">{student.name} ({student.college_id})</p>
                      <p className="text-xs text-gray-600">
                        {departmentName} | {course?.name || 'No Course'} | Year {course?.year || 'N/A'}
                      </p>
                    </div>
                    <Link to={`/admin/students/${student.id}`} className="text-blue-600 hover:underline text-sm font-medium">
                      Open Profile
                    </Link>
                  </div>
                );
              })
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const response = await axiosInstance.get('/reports/overall');
      setStats(response.data);
    } catch (error) {
      toast.error('Failed to load statistics');
    }
  };

  if (!stats) return <div>Loading...</div>;

  const studentFacultyRatio = stats.total_faculty > 0
    ? (stats.total_students / stats.total_faculty).toFixed(1)
    : 'N/A';
  const avgClassesPerSubject = stats.total_subjects > 0
    ? (stats.total_sessions / stats.total_subjects).toFixed(1)
    : '0.0';

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-8">
        <h1 className="text-3xl font-bold text-gray-900" data-testid="dashboard-title">Dashboard Overview</h1>
        <Button variant="outline" onClick={loadStats} data-testid="refresh-dashboard-button">Refresh</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card data-testid="total-students-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-500">Total Students</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{stats.total_students}</div>
          </CardContent>
        </Card>

        <Card data-testid="total-faculty-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-500">Total Faculty</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-purple-600">{stats.total_faculty}</div>
          </CardContent>
        </Card>

        <Card data-testid="total-subjects-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-500">Total Subjects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{stats.total_subjects}</div>
          </CardContent>
        </Card>

        <Card data-testid="total-sessions-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-500">Total Classes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-orange-600">{stats.total_sessions}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
        <Card data-testid="student-faculty-ratio-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-500">Student / Faculty Ratio</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-indigo-600">{studentFacultyRatio}</div>
          </CardContent>
        </Card>
        <Card data-testid="avg-classes-per-subject-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-500">Avg Classes per Subject</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-cyan-600">{avgClassesPerSubject}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Departments() {
  const [departments, setDepartments] = useState([]);
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    loadDepartments();
  }, []);

  const loadDepartments = async () => {
    try {
      const response = await axiosInstance.get('/admin/departments');
      setDepartments(response.data);
    } catch (error) {
      toast.error('Failed to load departments');
    }
  };

  const handleCreate = async () => {
    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedName || !trimmedCode) {
      toast.error('Department name and code are required');
      return;
    }
    const exists = departments.some((d) => normalizeText(d.code) === normalizeText(trimmedCode));
    if (exists) {
      toast.error('Department code already exists');
      return;
    }

    try {
      await axiosInstance.post('/admin/departments', { name: trimmedName, code: trimmedCode });
      toast.success('Department created successfully');
      setOpen(false);
      setName('');
      setCode('');
      loadDepartments();
    } catch (error) {
      toast.error('Failed to create department');
    }
  };

  const handleDeleteDepartment = async (departmentId) => {
    if (!window.confirm('Are you sure you want to remove this department?')) return;
    try {
      await axiosInstance.delete(`/admin/departments/${departmentId}`);
      toast.success('Department removed successfully');
      loadDepartments();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to remove department');
    }
  };

  const openEditDepartment = (department) => {
    setEditingDepartment(department);
    setEditName(department.name || '');
    setEditCode(department.code || '');
    setEditOpen(true);
  };

  const handleUpdateDepartment = async () => {
    if (!editingDepartment) return;
    const trimmedName = editName.trim();
    const trimmedCode = editCode.trim().toUpperCase();
    if (!trimmedName || !trimmedCode) {
      toast.error('Department name and code are required');
      return;
    }
    const exists = departments.some((d) =>
      d.id !== editingDepartment.id && normalizeText(d.code) === normalizeText(trimmedCode)
    );
    if (exists) {
      toast.error('Department code already exists');
      return;
    }

    try {
      await axiosInstance.put(`/admin/departments/${editingDepartment.id}`, {
        name: trimmedName,
        code: trimmedCode
      });
      toast.success('Department updated successfully');
      setEditOpen(false);
      setEditingDepartment(null);
      loadDepartments();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update department');
    }
  };

  const filteredDepartments = departments.filter((dept) => {
    if (!searchText.trim()) return true;
    const q = normalizeText(searchText);
    return normalizeText(dept.name).includes(q) || normalizeText(dept.code).includes(q);
  });

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900" data-testid="departments-title">Departments</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadDepartments}>Refresh</Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="add-department-button">Add Department</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Department</DialogTitle>
                <DialogDescription>Add a new department to the system</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <Label>Department Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Computer Science" data-testid="dept-name-input" />
                </div>
                <div>
                  <Label>Department Code</Label>
                  <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g., CS" data-testid="dept-code-input" />
                </div>
                <Button onClick={handleCreate} className="w-full" data-testid="create-dept-button">Create Department</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card className="mb-4">
        <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <p className="text-xs text-gray-500">Total Departments</p>
            <p className="text-2xl font-bold text-blue-600">{departments.length}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Visible</p>
            <p className="text-2xl font-bold text-green-600">{filteredDepartments.length}</p>
          </div>
          <div>
            <Label>Search</Label>
            <Input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search by name or code"
            />
          </div>
        </CardContent>
      </Card>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Code</th>
              <th>Created At</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredDepartments.map((dept) => (
              <tr key={dept.id} data-testid={`dept-row-${dept.code}`}>
                <td>
                  <Link
                    to={`/admin/departments/${dept.id}`}
                    className="text-blue-600 hover:underline font-medium"
                    data-testid={`department-details-${dept.code}`}
                  >
                    {dept.name}
                  </Link>
                </td>
                <td><span className="badge badge-info">{dept.code}</span></td>
                <td>{new Date(dept.created_at).toLocaleDateString()}</td>
                <td>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => openEditDepartment(dept)}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                      data-testid={`edit-dept-${dept.code}`}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteDepartment(dept.id)}
                      className="text-red-600 hover:text-red-800 text-sm font-medium"
                      data-testid={`remove-dept-${dept.code}`}
                    >
                      Remove
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredDepartments.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center py-6 text-gray-500">No departments found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Department</DialogTitle>
            <DialogDescription>Update department details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Department Name</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div>
              <Label>Department Code</Label>
              <Input value={editCode} onChange={(e) => setEditCode(e.target.value.toUpperCase())} />
            </div>
            <Button
              onClick={handleUpdateDepartment}
              className="w-full"
              disabled={!editName.trim() || !editCode.trim()}
            >
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DepartmentClassesView() {
  const { departmentId } = useParams();
  const [loading, setLoading] = useState(true);
  const [department, setDepartment] = useState(null);
  const [departmentCourses, setDepartmentCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [classOpen, setClassOpen] = useState(false);
  const [editClassOpen, setEditClassOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [className, setClassName] = useState('');
  const [classCode, setClassCode] = useState('');
  const [classYear, setClassYear] = useState('1');
  const [editClassName, setEditClassName] = useState('');
  const [editClassCode, setEditClassCode] = useState('');
  const [editClassYear, setEditClassYear] = useState('1');

  useEffect(() => {
    loadDepartmentData();
  }, [departmentId]);

  const loadDepartmentData = async () => {
    setLoading(true);
    try {
      const [departmentsRes, coursesRes, usersRes] = await Promise.all([
        axiosInstance.get('/admin/departments'),
        axiosInstance.get('/admin/courses'),
        axiosInstance.get('/admin/users')
      ]);

      const currentDepartment = departmentsRes.data.find((d) => d.id === departmentId) || null;
      const courses = coursesRes.data
        .filter((course) => course.department_id === departmentId)
        .sort((a, b) => (a.year - b.year) || a.name.localeCompare(b.name));
      const studentUsers = usersRes.data.filter((u) => u.role === 'student');

      setDepartment(currentDepartment);
      setDepartmentCourses(courses);
      setStudents(studentUsers);
    } catch (error) {
      toast.error('Failed to load department classes');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (!department) {
    return (
      <div className="space-y-4">
        <p className="text-red-600 font-medium">Department not found.</p>
        <Link to="/admin/departments" className="text-blue-600 hover:underline">Back to Departments</Link>
      </div>
    );
  }

  const courseStudentCount = departmentCourses.reduce((acc, course) => {
    acc[course.id] = students.filter((s) => s.course_id === course.id).length;
    return acc;
  }, {});

  const yearBuckets = departmentCourses.reduce((acc, course) => {
    const key = String(course.year || 'N/A');
    if (!acc[key]) acc[key] = { classes: 0, students: 0 };
    acc[key].classes += 1;
    acc[key].students += courseStudentCount[course.id] || 0;
    return acc;
  }, {});

  const handleCreateClass = async () => {
    const payload = {
      name: className.trim(),
      code: classCode.trim().toUpperCase(),
      department_id: department.id,
      year: parseInt(classYear, 10),
    };

    if (!payload.name || !payload.code || !payload.department_id) {
      toast.error('Class name and code are required');
      return;
    }

    const duplicateCode = departmentCourses.some(
      (c) => normalizeText(c.code) === normalizeText(payload.code)
    );
    if (duplicateCode) {
      toast.error('Class code already exists in this department');
      return;
    }

    try {
      await axiosInstance.post('/admin/courses', payload);
      toast.success('Class added successfully');
      setClassOpen(false);
      setClassName('');
      setClassCode('');
      setClassYear('1');
      loadDepartmentData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add class');
    }
  };

  const openEditClass = (course) => {
    setEditingClass(course);
    setEditClassName(course.name || '');
    setEditClassCode(course.code || '');
    setEditClassYear(String(course.year || '1'));
    setEditClassOpen(true);
  };

  const handleUpdateClass = async () => {
    if (!editingClass) return;
    const payload = {
      name: editClassName.trim(),
      code: editClassCode.trim().toUpperCase(),
      department_id: department.id,
      year: parseInt(editClassYear, 10),
    };

    if (!payload.name || !payload.code || !payload.department_id) {
      toast.error('Class name and code are required');
      return;
    }

    const duplicateCode = departmentCourses.some(
      (c) => c.id !== editingClass.id && normalizeText(c.code) === normalizeText(payload.code)
    );
    if (duplicateCode) {
      toast.error('Class code already exists in this department');
      return;
    }

    try {
      await axiosInstance.put(`/admin/courses/${editingClass.id}`, payload);
      toast.success('Class updated successfully');
      setEditClassOpen(false);
      setEditingClass(null);
      loadDepartmentData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update class');
    }
  };

  const handleDeleteClass = async (courseId) => {
    if (!window.confirm('Are you sure you want to remove this class?')) return;
    try {
      await axiosInstance.delete(`/admin/courses/${courseId}`);
      toast.success('Class removed successfully');
      loadDepartmentData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to remove class');
    }
  };

  return (
    <div>
      <div className="mb-6">
        <Link to="/admin/departments" className="text-blue-600 hover:underline text-sm">
          Back to Departments
        </Link>
      </div>

      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{department.name} Classes</h1>
          <p className="text-sm text-gray-500 mt-1">Code: {department.code}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setClassOpen(true)}>Add Class</Button>
          <Button variant="outline" onClick={loadDepartmentData}>Refresh</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-500">Total Classes</p>
            <p className="text-2xl font-bold text-blue-600">{departmentCourses.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-500">Total Students in Department</p>
            <p className="text-2xl font-bold text-green-600">
              {departmentCourses.reduce((sum, c) => sum + (courseStudentCount[c.id] || 0), 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-500">Years Available</p>
            <p className="text-2xl font-bold text-indigo-600">{Object.keys(yearBuckets).length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Year Summary</CardTitle>
        </CardHeader>
        <CardContent>
          {Object.keys(yearBuckets).length === 0 ? (
            <p className="text-gray-500">No year data available.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {Object.keys(yearBuckets).sort((a, b) => Number(a) - Number(b)).map((yearKey) => (
                <div key={yearKey} className="rounded-lg border p-3 bg-gray-50">
                  <p className="text-xs text-gray-500">Year {yearKey}</p>
                  <p className="font-semibold text-gray-900">Classes: {yearBuckets[yearKey].classes}</p>
                  <p className="text-sm text-gray-700">Students: {yearBuckets[yearKey].students}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Class Name</th>
              <th>Class Code</th>
              <th>Year</th>
              <th>Students</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {departmentCourses.map((course) => (
              <tr key={course.id}>
                <td>
                  <Link
                    to={`/admin/departments/${department.id}/courses/${course.id}`}
                    className="text-blue-600 hover:underline font-medium"
                  >
                    {course.name}
                  </Link>
                </td>
                <td><span className="badge badge-info">{course.code}</span></td>
                <td>Year {course.year}</td>
                <td>{courseStudentCount[course.id] || 0}</td>
                <td>
                  <div className="flex items-center gap-3">
                    <Link
                      to={`/admin/departments/${department.id}/courses/${course.id}`}
                      className="text-blue-600 hover:underline font-medium"
                    >
                      Add Student
                    </Link>
                    <button
                      onClick={() => openEditClass(course)}
                      className="text-indigo-600 hover:text-indigo-800 text-sm font-medium"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteClass(course.id)}
                      className="text-red-600 hover:text-red-800 text-sm font-medium"
                    >
                      Remove
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {departmentCourses.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center py-6 text-gray-500">
                  <div className="flex flex-col items-center gap-2">
                    <span>No classes found for this department.</span>
                    <Button size="sm" onClick={() => setClassOpen(true)}>Add First Class</Button>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={classOpen} onOpenChange={setClassOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Class</DialogTitle>
            <DialogDescription>Create a class for {department.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Class Name</Label>
              <Input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="e.g., Computer Science - Year 1" />
            </div>
            <div>
              <Label>Class Code</Label>
              <Input value={classCode} onChange={(e) => setClassCode(e.target.value.toUpperCase())} placeholder="e.g., CS-Y1" />
            </div>
            <div>
              <Label>Year</Label>
              <Select value={classYear} onValueChange={setClassYear}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Year 1</SelectItem>
                  <SelectItem value="2">Year 2</SelectItem>
                  <SelectItem value="3">Year 3</SelectItem>
                  <SelectItem value="4">Year 4</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={handleCreateClass}>Create Class</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editClassOpen} onOpenChange={setEditClassOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Class</DialogTitle>
            <DialogDescription>Update class details in {department.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Class Name</Label>
              <Input value={editClassName} onChange={(e) => setEditClassName(e.target.value)} />
            </div>
            <div>
              <Label>Class Code</Label>
              <Input value={editClassCode} onChange={(e) => setEditClassCode(e.target.value.toUpperCase())} />
            </div>
            <div>
              <Label>Year</Label>
              <Select value={editClassYear} onValueChange={setEditClassYear}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Year 1</SelectItem>
                  <SelectItem value="2">Year 2</SelectItem>
                  <SelectItem value="3">Year 3</SelectItem>
                  <SelectItem value="4">Year 4</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={handleUpdateClass}>Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DepartmentCourseStudentsView() {
  const { departmentId, courseId } = useParams();
  const [loading, setLoading] = useState(true);
  const [department, setDepartment] = useState(null);
  const [course, setCourse] = useState(null);
  const [deptCourses, setDeptCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [newCollegeId, setNewCollegeId] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newCourseId, setNewCourseId] = useState('');
  const [editCollegeId, setEditCollegeId] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editCourseId, setEditCourseId] = useState('');

  useEffect(() => {
    loadCourseStudentsData();
  }, [departmentId, courseId]);

  const loadCourseStudentsData = async () => {
    setLoading(true);
    try {
      const [departmentsRes, coursesRes, usersRes] = await Promise.all([
        axiosInstance.get('/admin/departments'),
        axiosInstance.get('/admin/courses'),
        axiosInstance.get('/admin/users')
      ]);

      const currentDepartment = departmentsRes.data.find((d) => d.id === departmentId) || null;
      const coursesInDepartment = coursesRes.data.filter((c) => c.department_id === departmentId);
      const selectedCourse = coursesInDepartment.find((c) => c.id === courseId) || null;
      const allStudents = usersRes.data.filter((u) => u.role === 'student');

      setDepartment(currentDepartment);
      setDeptCourses(coursesInDepartment);
      setCourse(selectedCourse);
      setStudents(allStudents);
      if (!newCourseId && selectedCourse?.id) {
        setNewCourseId(selectedCourse.id);
      }
    } catch (error) {
      toast.error('Failed to load class students');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (!department || !course) {
    return (
      <div className="space-y-4">
        <p className="text-red-600 font-medium">Class or department not found.</p>
        <Link to="/admin/departments" className="text-blue-600 hover:underline">Back to Departments</Link>
      </div>
    );
  }

  const studentsInSelectedCourse = students
    .filter((s) => s.course_id === course.id)
    .sort((a, b) => String(a.college_id).localeCompare(String(b.college_id)));

  const departmentYearBuckets = deptCourses.reduce((acc, c) => {
    const key = String(c.year || 'N/A');
    if (!acc[key]) acc[key] = [];
    acc[key].push(c);
    return acc;
  }, {});

  const resetAddForm = () => {
    setNewCollegeId('');
    setNewName('');
    setNewEmail('');
    setNewPassword('');
    setNewCourseId(course?.id || '');
  };

  const handleAddStudent = async () => {
    const payload = {
      college_id: newCollegeId.trim(),
      name: newName.trim(),
      email: newEmail.trim(),
      password: newPassword,
      role: 'student',
      department_id: department.id,
      course_id: newCourseId || course.id
    };

    if (!payload.college_id || !payload.name || !payload.email || !payload.password || !payload.course_id) {
      toast.error('All student fields are required');
      return;
    }

    try {
      await axiosInstance.post('/admin/users', payload);
      toast.success('Student added successfully');
      setAddOpen(false);
      resetAddForm();
      loadCourseStudentsData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add student');
    }
  };

  const openEditStudent = (student) => {
    setEditingStudent(student);
    setEditCollegeId(student.college_id || '');
    setEditName(student.name || '');
    setEditEmail(student.email || '');
    setEditPassword('');
    setEditCourseId(student.course_id || course.id);
    setEditOpen(true);
  };

  const handleUpdateStudent = async () => {
    if (!editingStudent) return;

    const payload = {
      college_id: editCollegeId.trim(),
      name: editName.trim(),
      email: editEmail.trim(),
      password: editPassword,
      role: 'student',
      department_id: department.id,
      course_id: editCourseId || course.id
    };

    if (!payload.college_id || !payload.name || !payload.email || !payload.password || !payload.course_id) {
      toast.error('All fields including new password are required for edit');
      return;
    }

    try {
      await axiosInstance.put(`/admin/users/${editingStudent.id}`, payload);
      toast.success('Student updated successfully');
      setEditOpen(false);
      setEditingStudent(null);
      loadCourseStudentsData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update student');
    }
  };

  const handleDeleteStudent = async (studentId) => {
    if (!window.confirm('Are you sure you want to remove this student?')) return;
    try {
      await axiosInstance.delete(`/admin/users/${studentId}`);
      toast.success('Student removed successfully');
      loadCourseStudentsData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to remove student');
    }
  };

  return (
    <div>
      <div className="mb-6">
        <Link to={`/admin/departments/${department.id}`} className="text-blue-600 hover:underline text-sm">
          Back to {department.name} Classes
        </Link>
      </div>

      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{course.name}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {department.name} | Year {course.year} | {course.code}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setAddOpen(true)}>Add Student</Button>
          <Button variant="outline" onClick={loadCourseStudentsData}>Refresh</Button>
        </div>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Students in Selected Class</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>College ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Class</th>
                  <th>Year</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {studentsInSelectedCourse.map((student) => (
                  <tr key={student.id}>
                    <td><span className="badge badge-info">{student.college_id}</span></td>
                    <td>{student.name}</td>
                    <td>{student.email}</td>
                    <td>{department.name}</td>
                    <td>{course.name}</td>
                    <td>Year {course.year}</td>
                    <td>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => openEditStudent(student)}
                          className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteStudent(student.id)}
                          className="text-red-600 hover:text-red-800 text-sm font-medium"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {studentsInSelectedCourse.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-6 text-gray-500">
                      No students found in this class.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Year-wise Categorized Students (Department)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {Object.keys(departmentYearBuckets).sort((a, b) => Number(a) - Number(b)).map((yearKey) => {
            const yearCourses = departmentYearBuckets[yearKey];
            const yearCourseIds = new Set(yearCourses.map((c) => c.id));
            const yearStudents = students.filter((s) => yearCourseIds.has(s.course_id));
            return (
              <div key={yearKey} className="rounded-lg border p-4">
                <h3 className="font-semibold text-gray-900 mb-1">Year {yearKey}</h3>
                <p className="text-sm text-gray-500 mb-3">
                  Classes: {yearCourses.length} | Students: {yearStudents.length}
                </p>
                <div className="space-y-2">
                  {yearCourses.map((yearCourse) => {
                    const yearCourseStudents = yearStudents.filter((s) => s.course_id === yearCourse.id);
                    return (
                      <div key={yearCourse.id} className="flex items-center justify-between bg-gray-50 rounded-md px-3 py-2">
                        <div>
                          <p className="font-medium">
                            {yearCourse.name}
                            {yearCourse.id === course.id ? ' (Selected)' : ''}
                          </p>
                          <p className="text-xs text-gray-500">{yearCourse.code}</p>
                        </div>
                        <div className="text-sm font-semibold text-gray-700">
                          {yearCourseStudents.length} students
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {Object.keys(departmentYearBuckets).length === 0 && (
            <p className="text-gray-500">No year categories available for this department.</p>
          )}
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Student</DialogTitle>
            <DialogDescription>Add a student inside {department.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>College ID</Label>
              <Input value={newCollegeId} onChange={(e) => setNewCollegeId(e.target.value)} placeholder="e.g., STU2050" />
            </div>
            <div>
              <Label>Name</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Student name" />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="student@college.edu" />
            </div>
            <div>
              <Label>Password</Label>
              <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Enter password" />
            </div>
            <div>
              <Label>Class</Label>
              <Select value={newCourseId} onValueChange={setNewCourseId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {deptCourses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} (Year {c.year})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleAddStudent} className="w-full">Create Student</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Student</DialogTitle>
            <DialogDescription>Update student details in {department.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>College ID</Label>
              <Input value={editCollegeId} onChange={(e) => setEditCollegeId(e.target.value)} />
            </div>
            <div>
              <Label>Name</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </div>
            <div>
              <Label>New Password</Label>
              <Input
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Required due to current backend update API"
              />
            </div>
            <div>
              <Label>Class</Label>
              <Select value={editCourseId} onValueChange={setEditCourseId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {deptCourses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} (Year {c.year})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleUpdateStudent} className="w-full">Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Courses() {
  const [courses, setCourses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [year, setYear] = useState('1');
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editDepartmentId, setEditDepartmentId] = useState('');
  const [editYear, setEditYear] = useState('1');
  const [searchText, setSearchText] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');

  useEffect(() => {
    loadCourses();
    loadDepartments();
  }, []);

  const loadCourses = async () => {
    try {
      const response = await axiosInstance.get('/admin/courses');
      setCourses(response.data);
    } catch (error) {
      toast.error('Failed to load courses');
    }
  };

  const loadDepartments = async () => {
    try {
      const response = await axiosInstance.get('/admin/departments');
      setDepartments(response.data);
    } catch (error) {
      toast.error('Failed to load departments');
    }
  };

  const handleCreate = async () => {
    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedName || !trimmedCode || !departmentId) {
      toast.error('Name, code and department are required');
      return;
    }
    const duplicateCode = courses.some((c) => normalizeText(c.code) === normalizeText(trimmedCode));
    if (duplicateCode) {
      toast.error('Course code already exists');
      return;
    }

    try {
      await axiosInstance.post('/admin/courses', { name: trimmedName, code: trimmedCode, department_id: departmentId, year: parseInt(year) });
      toast.success('Course created successfully');
      setOpen(false);
      setName('');
      setCode('');
      setDepartmentId('');
      setYear('1');
      loadCourses();
    } catch (error) {
      toast.error('Failed to create course');
    }
  };

  const handleDeleteCourse = async (courseId) => {
    if (!window.confirm('Are you sure you want to remove this course?')) return;
    try {
      await axiosInstance.delete(`/admin/courses/${courseId}`);
      toast.success('Course removed successfully');
      loadCourses();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to remove course');
    }
  };

  const openEditCourse = (course) => {
    setEditingCourse(course);
    setEditName(course.name || '');
    setEditCode(course.code || '');
    setEditDepartmentId(course.department_id || '');
    setEditYear(String(course.year || '1'));
    setEditOpen(true);
  };

  const handleUpdateCourse = async () => {
    if (!editingCourse) return;
    const trimmedName = editName.trim();
    const trimmedCode = editCode.trim().toUpperCase();
    if (!trimmedName || !trimmedCode || !editDepartmentId) {
      toast.error('Name, code and department are required');
      return;
    }
    const duplicateCode = courses.some((c) =>
      c.id !== editingCourse.id && normalizeText(c.code) === normalizeText(trimmedCode)
    );
    if (duplicateCode) {
      toast.error('Course code already exists');
      return;
    }

    try {
      await axiosInstance.put(`/admin/courses/${editingCourse.id}`, {
        name: trimmedName,
        code: trimmedCode,
        department_id: editDepartmentId,
        year: parseInt(editYear, 10),
      });
      toast.success('Course updated successfully');
      setEditOpen(false);
      setEditingCourse(null);
      loadCourses();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update course');
    }
  };

  const departmentNameMap = departments.reduce((acc, dept) => {
    acc[dept.id] = dept.name;
    return acc;
  }, {});

  const filteredCourses = courses.filter((course) => {
    if (departmentFilter !== 'all' && course.department_id !== departmentFilter) return false;
    if (yearFilter !== 'all' && String(course.year) !== yearFilter) return false;
    if (!searchText.trim()) return true;
    const q = normalizeText(searchText);
    return (
      normalizeText(course.name).includes(q) ||
      normalizeText(course.code).includes(q) ||
      normalizeText(departmentNameMap[course.department_id]).includes(q)
    );
  });

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900" data-testid="courses-title">Courses</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadCourses}>Refresh</Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="add-course-button">Add Course</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Course</DialogTitle>
                <DialogDescription>Add a new course to a department</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <Label>Course Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Computer Science - Year 1" data-testid="course-name-input" />
                </div>
                <div>
                  <Label>Course Code</Label>
                  <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g., CS-Y1" data-testid="course-code-input" />
                </div>
                <div>
                  <Label>Department</Label>
                  <Select value={departmentId} onValueChange={setDepartmentId}>
                    <SelectTrigger data-testid="dept-select">
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Year</Label>
                  <Select value={year} onValueChange={setYear}>
                    <SelectTrigger data-testid="year-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Year 1</SelectItem>
                      <SelectItem value="2">Year 2</SelectItem>
                      <SelectItem value="3">Year 3</SelectItem>
                      <SelectItem value="4">Year 4</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleCreate} className="w-full" data-testid="create-course-button">Create Course</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card className="mb-4">
        <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <p className="text-xs text-gray-500">Total Courses</p>
            <p className="text-2xl font-bold text-blue-600">{courses.length}</p>
          </div>
          <div>
            <Label>Search</Label>
            <Input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Name, code, department" />
          </div>
          <div>
            <Label>Department</Label>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Year</Label>
            <Select value={yearFilter} onValueChange={setYearFilter}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                <SelectItem value="1">Year 1</SelectItem>
                <SelectItem value="2">Year 2</SelectItem>
                <SelectItem value="3">Year 3</SelectItem>
                <SelectItem value="4">Year 4</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Code</th>
              <th>Department</th>
              <th>Year</th>
              <th>Created At</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredCourses.map((course) => (
              <tr key={course.id} data-testid={`course-row-${course.code}`}>
                <td>{course.name}</td>
                <td><span className="badge badge-info">{course.code}</span></td>
                <td>{departmentNameMap[course.department_id] || 'Unknown Department'}</td>
                <td>{course.year}</td>
                <td>{new Date(course.created_at).toLocaleDateString()}</td>
                <td>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => openEditCourse(course)}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                      data-testid={`edit-course-${course.code}`}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteCourse(course.id)}
                      className="text-red-600 hover:text-red-800 text-sm font-medium"
                      data-testid={`remove-course-${course.code}`}
                    >
                      Remove
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredCourses.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center py-6 text-gray-500">No courses found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Course</DialogTitle>
            <DialogDescription>Update course details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Course Name</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div>
              <Label>Course Code</Label>
              <Input value={editCode} onChange={(e) => setEditCode(e.target.value.toUpperCase())} />
            </div>
            <div>
              <Label>Department</Label>
              <Select value={editDepartmentId} onValueChange={setEditDepartmentId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Year</Label>
              <Select value={editYear} onValueChange={setEditYear}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Year 1</SelectItem>
                  <SelectItem value="2">Year 2</SelectItem>
                  <SelectItem value="3">Year 3</SelectItem>
                  <SelectItem value="4">Year 4</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleUpdateCourse}
              className="w-full"
              disabled={!editName.trim() || !editCode.trim() || !editDepartmentId}
            >
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Subjects() {
  const [subjects, setSubjects] = useState([]);
  const [courses, setCourses] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false); // New: Modal for Re-assignment
  const [selectedSubject, setSelectedSubject] = useState(null); // New: Tracks which subject to edit
  const [editingSubject, setEditingSubject] = useState(null);
  const [newFacultyId, setNewFacultyId] = useState(''); // New: Tracks the substitute choice

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [courseId, setCourseId] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editCourseId, setEditCourseId] = useState('');
  const [editFacultyId, setEditFacultyId] = useState('');
  const [searchText, setSearchText] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [assignmentFilter, setAssignmentFilter] = useState('all');

  useEffect(() => {
    loadSubjects();
    loadCourses();
    loadFaculty();
  }, []);

  const loadSubjects = async () => {
    try {
      const response = await axiosInstance.get('/admin/subjects');
      setSubjects(response.data);
    } catch (error) { toast.error('Failed to load subjects'); }
  };

  const loadCourses = async () => {
    try {
      const response = await axiosInstance.get('/admin/courses');
      setCourses(response.data);
    } catch (error) { toast.error('Failed to load courses'); }
  };

  const loadFaculty = async () => {
    try {
      const response = await axiosInstance.get('/admin/users');
      setFaculty(response.data.filter(u => u.role === 'faculty'));
    } catch (error) { toast.error('Failed to load faculty'); }
  };

  const handleCreate = async () => {
    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedName || !trimmedCode || !courseId) {
      toast.error('Subject name, code and course are required');
      return;
    }
    const duplicateCode = subjects.some((s) => normalizeText(s.code) === normalizeText(trimmedCode));
    if (duplicateCode) {
      toast.error('Subject code already exists');
      return;
    }

    try {
      await axiosInstance.post('/admin/subjects', { name: trimmedName, code: trimmedCode, course_id: courseId, faculty_id: facultyId || null });
      toast.success('Subject created');
      setOpen(false);
      setName(''); setCode(''); setCourseId(''); setFacultyId('');
      loadSubjects();
    } catch (error) { toast.error('Failed to create'); }
  };

  // NEW: Logical handler for the substitute staff reassignment
  const handleReassign = async () => {
    if (!selectedSubject) return;
    try {
      await axiosInstance.put(`/admin/subjects/${selectedSubject.id}`, {
        name: selectedSubject.name,
        code: selectedSubject.code,
        course_id: selectedSubject.course_id,
        faculty_id: newFacultyId || null
      });
      toast.success('Substitute faculty assigned successfully');
      setAssignModalOpen(false);
      loadSubjects();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Re-assignment failed');
    }
  };

  const handleDeleteSubject = async (subjectId) => {
    if (!window.confirm('Are you sure you want to remove this subject?')) return;
    try {
      await axiosInstance.delete(`/admin/subjects/${subjectId}`);
      toast.success('Subject removed successfully');
      loadSubjects();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to remove subject');
    }
  };

  const openEditSubject = (subject) => {
    setEditingSubject(subject);
    setEditName(subject.name || '');
    setEditCode(subject.code || '');
    setEditCourseId(subject.course_id || '');
    setEditFacultyId(subject.faculty_id || '');
    setEditOpen(true);
  };

  const handleUpdateSubject = async () => {
    if (!editingSubject) return;
    const trimmedName = editName.trim();
    const trimmedCode = editCode.trim().toUpperCase();
    if (!trimmedName || !trimmedCode || !editCourseId) {
      toast.error('Subject name, code and course are required');
      return;
    }
    const duplicateCode = subjects.some((s) =>
      s.id !== editingSubject.id && normalizeText(s.code) === normalizeText(trimmedCode)
    );
    if (duplicateCode) {
      toast.error('Subject code already exists');
      return;
    }

    try {
      await axiosInstance.put(`/admin/subjects/${editingSubject.id}`, {
        name: trimmedName,
        code: trimmedCode,
        course_id: editCourseId,
        faculty_id: editFacultyId || null
      });
      toast.success('Subject updated successfully');
      setEditOpen(false);
      setEditingSubject(null);
      loadSubjects();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update subject');
    }
  };

  const openAssignModal = (subject) => {
    setSelectedSubject(subject);
    setNewFacultyId(subject.faculty_id || '');
    setAssignModalOpen(true);
  };

  const courseNameMap = courses.reduce((acc, course) => {
    acc[course.id] = course.name;
    return acc;
  }, {});

  const facultyNameMap = faculty.reduce((acc, member) => {
    acc[member.id] = member.name;
    return acc;
  }, {});

  const assignedCount = subjects.filter((s) => !!s.faculty_id).length;
  const unassignedCount = subjects.length - assignedCount;

  const filteredSubjects = subjects.filter((subject) => {
    if (courseFilter !== 'all' && subject.course_id !== courseFilter) return false;
    if (assignmentFilter === 'assigned' && !subject.faculty_id) return false;
    if (assignmentFilter === 'unassigned' && !!subject.faculty_id) return false;
    if (!searchText.trim()) return true;

    const q = normalizeText(searchText);
    return (
      normalizeText(subject.name).includes(q) ||
      normalizeText(subject.code).includes(q) ||
      normalizeText(courseNameMap[subject.course_id]).includes(q) ||
      normalizeText(facultyNameMap[subject.faculty_id]).includes(q)
    );
  });

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Subjects</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadSubjects}>Refresh</Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button>Add Subject</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Subject</DialogTitle>
                <DialogDescription>Add a new subject and optionally assign faculty</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <Label>Subject Name</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Data Structures"
                    data-testid="subject-name-input"
                  />
                </div>
                <div>
                  <Label>Subject Code</Label>
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g., CS101"
                    data-testid="subject-code-input"
                  />
                </div>
                <div>
                  <Label>Course</Label>
                  <Select value={courseId} onValueChange={setCourseId}>
                    <SelectTrigger data-testid="course-select">
                      <SelectValue placeholder="Select course" />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Assign Faculty (Optional)</Label>
                  <Select value={facultyId || "unassigned"} onValueChange={(value) => setFacultyId(value === "unassigned" ? "" : value)}>
                    <SelectTrigger data-testid="faculty-select">
                      <SelectValue placeholder="Select faculty" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Not Assigned</SelectItem>
                      {faculty.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.name} ({f.college_id})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={handleCreate}
                  className="w-full"
                  data-testid="create-subject-button"
                  disabled={!name.trim() || !code.trim() || !courseId}
                >
                  Create Subject
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card className="mb-4">
        <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
          <div>
            <p className="text-xs text-gray-500">Total</p>
            <p className="text-2xl font-bold text-blue-600">{subjects.length}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Assigned</p>
            <p className="text-2xl font-bold text-green-600">{assignedCount}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Unassigned</p>
            <p className="text-2xl font-bold text-amber-600">{unassignedCount}</p>
          </div>
          <div>
            <Label>Search</Label>
            <Input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Name, code, course, faculty" />
          </div>
          <div>
            <Label>Course</Label>
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                {courses.map((course) => (
                  <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Assignment</Label>
            <Select value={assignmentFilter} onValueChange={setAssignmentFilter}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="assigned">Assigned</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* NEW: RE-ASSIGN FACULTY DIALOG */}
      <Dialog open={assignModalOpen} onOpenChange={setAssignModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Substitute Staff Assignment</DialogTitle>
            <DialogDescription>Change faculty for: {selectedSubject?.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <Label>Select Substitute Staff</Label>
            <Select value={newFacultyId || "unassigned"} onValueChange={(value) => setNewFacultyId(value === "unassigned" ? "" : value)}>
              <SelectTrigger><SelectValue placeholder="Choose staff" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Not Assigned</SelectItem>
                {faculty.map((f) => (
                  <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={handleReassign} className="w-full">Update Assignment</Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Subject</DialogTitle>
            <DialogDescription>Update subject details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Subject Name</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div>
              <Label>Subject Code</Label>
              <Input value={editCode} onChange={(e) => setEditCode(e.target.value.toUpperCase())} />
            </div>
            <div>
              <Label>Course</Label>
              <Select value={editCourseId} onValueChange={setEditCourseId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select course" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Assign Faculty (Optional)</Label>
              <Select value={editFacultyId || "unassigned"} onValueChange={(value) => setEditFacultyId(value === "unassigned" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select faculty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Not Assigned</SelectItem>
                  {faculty.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name} ({f.college_id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleUpdateSubject}
              className="w-full"
              disabled={!editName.trim() || !editCode.trim() || !editCourseId}
            >
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Code</th>
              <th>Course</th>
              <th>Faculty</th>
              <th>Actions</th> {/* New Column */}
            </tr>
          </thead>
          <tbody>
            {filteredSubjects.map((subject) => {
              const assignedFaculty = faculty.find(f => f.id === subject.faculty_id);
              return (
                <tr key={subject.id}>
                  <td>{subject.name}</td>
                  <td><span className="badge badge-info">{subject.code}</span></td>
                  <td>{courseNameMap[subject.course_id] || 'Unknown Course'}</td>
                  <td>{assignedFaculty ? assignedFaculty.name : 'Not assigned'}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => openEditSubject(subject)}>
                        Edit
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openAssignModal(subject)}>
                        Re-assign
                      </Button>
                      <button
                        onClick={() => handleDeleteSubject(subject.id)}
                        className="text-red-600 hover:text-red-800 text-sm font-medium"
                        data-testid={`remove-subject-${subject.code}`}
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredSubjects.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center py-6 text-gray-500">No subjects found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Users({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [open, setOpen] = useState(false);
  const [collegeId, setCollegeId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const [departmentId, setDepartmentId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [searchText, setSearchText] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [editOpen, setEditOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editCollegeId, setEditCollegeId] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState('student');
  const [editDepartmentId, setEditDepartmentId] = useState('');
  const [editCourseId, setEditCourseId] = useState('');

  useEffect(() => {
    loadUsers();
    loadDepartments();
    loadCourses();
  }, []);

  const loadUsers = async () => {
    try {
      const response = await axiosInstance.get('/admin/users');
      setUsers(response.data);
    } catch (error) {
      toast.error('Failed to load users');
    }
  };

  const loadDepartments = async () => {
    try {
      const response = await axiosInstance.get('/admin/departments');
      setDepartments(response.data);
    } catch (error) {
      toast.error('Failed to load departments');
    }
  };

  const loadCourses = async () => {
    try {
      const response = await axiosInstance.get('/admin/courses');
      setCourses(response.data);
    } catch (error) {
      toast.error('Failed to load courses');
    }
  };

  const handleCreate = async () => {
    try {
      await axiosInstance.post('/admin/users', {
        college_id: collegeId,
        name,
        email,
        password,
        role,
        department_id: departmentId || null,
        course_id: courseId || null
      });
      toast.success('User created successfully');
      setOpen(false);
      resetForm();
      loadUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create user');
    }
  };

  const resetForm = () => {
    setCollegeId('');
    setName('');
    setEmail('');
    setPassword('');
    setRole('student');
    setDepartmentId('');
    setCourseId('');
  };

  const handleDelete = async (userId) => {
    if (userId === currentUser?.id) {
      toast.error('You cannot delete your own account');
      return;
    }

    if (window.confirm('Are you sure you want to delete this user?')) {
      try {
        await axiosInstance.delete(`/admin/users/${userId}`);
        toast.success('User deleted successfully');
        loadUsers();
      } catch (error) {
        toast.error(error.response?.data?.detail || 'Failed to delete user');
      }
    }
  };

  const openEditUser = (user) => {
    setEditingUser(user);
    setEditCollegeId(user.college_id || '');
    setEditName(user.name || '');
    setEditEmail(user.email || '');
    setEditPassword('');
    setEditRole(user.role || 'student');
    setEditDepartmentId(user.department_id || '');
    setEditCourseId(user.course_id || '');
    setEditOpen(true);
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;

    const payload = {
      college_id: editCollegeId.trim(),
      name: editName.trim(),
      email: editEmail.trim(),
      password: editPassword,
      role: editRole,
      department_id: editDepartmentId || null,
      course_id: editRole === 'student' ? (editCourseId || null) : null
    };

    if (!payload.college_id || !payload.name || !payload.email || !payload.password || !payload.role) {
      toast.error('College ID, name, email, role, and password are required');
      return;
    }

    if (payload.role === 'student' && !payload.course_id) {
      toast.error('Course is required for students');
      return;
    }

    try {
      await axiosInstance.put(`/admin/users/${editingUser.id}`, payload);
      toast.success('User updated successfully');
      setEditOpen(false);
      setEditingUser(null);
      loadUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update user');
    }
  };

  const departmentNameMap = departments.reduce((acc, d) => {
    acc[d.id] = d.name;
    return acc;
  }, {});

  const courseMap = courses.reduce((acc, c) => {
    acc[c.id] = c;
    return acc;
  }, {});

  const normalizedSearch = searchText.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    const roleMatches = roleFilter === 'all' || u.role === roleFilter;
    if (!roleMatches) return false;

    const resolvedDepartmentId = u.department_id || courseMap[u.course_id]?.department_id;
    const resolvedCourseId = u.course_id;
    const resolvedYear = courseMap[u.course_id]?.year ? String(courseMap[u.course_id].year) : 'N/A';

    if (departmentFilter !== 'all' && resolvedDepartmentId !== departmentFilter) return false;
    if (courseFilter !== 'all' && resolvedCourseId !== courseFilter) return false;
    if (yearFilter !== 'all' && resolvedYear !== yearFilter) return false;

    if (!normalizedSearch) return true;

    return [
      u.name,
      u.email,
      u.college_id,
      departmentNameMap[resolvedDepartmentId],
      courseMap[resolvedCourseId]?.name,
      resolvedYear
    ].some((field) =>
      String(field || '').toLowerCase().includes(normalizedSearch)
    );
  });

  const userCounts = users.reduce((acc, u) => {
    if (u.role === 'admin') acc.admin += 1;
    if (u.role === 'faculty') acc.faculty += 1;
    if (u.role === 'student') acc.student += 1;
    return acc;
  }, { admin: 0, faculty: 0, student: 0 });

  const handleExportUsersCsv = () => {
    const rows = filteredUsers.map((u) => [
      u.college_id || '',
      u.name || '',
      u.email || '',
      u.role || '',
      departmentNameMap[u.department_id || courseMap[u.course_id]?.department_id] || '',
      courseMap[u.course_id]?.name || '',
      courseMap[u.course_id]?.year || '',
    ]);
    const header = ['College ID', 'Name', 'Email', 'Role', 'Department', 'Course', 'Year'];
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'users-export.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900" data-testid="users-title">Users Management</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="add-user-button">Add User</Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create User</DialogTitle>
              <DialogDescription>Add a new admin, faculty or student to the system</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <Label>College ID</Label>
                <Input value={collegeId} onChange={(e) => setCollegeId(e.target.value)} placeholder="e.g., STU2050" data-testid="user-college-id-input" />
              </div>
              <div>
                <Label>Full Name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., John Doe" data-testid="user-name-input" />
              </div>
              <div>
                <Label>Email</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e.g., john@college.edu" data-testid="user-email-input" />
              </div>
              <div>
                <Label>Password</Label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" data-testid="user-password-input" />
              </div>
              <div>
                <Label>Role</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger data-testid="user-role-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="faculty">Faculty</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Department</Label>
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger data-testid="user-dept-select">
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {role === 'student' && (
                <div>
                  <Label>Course</Label>
                  <Select value={courseId} onValueChange={setCourseId}>
                    <SelectTrigger data-testid="user-course-select">
                      <SelectValue placeholder="Select course" />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button onClick={handleCreate} className="w-full" data-testid="create-user-button">Create User</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-500">Admins</p>
            <p className="text-2xl font-bold text-red-600">{userCounts.admin}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-500">Faculty</p>
            <p className="text-2xl font-bold text-amber-600">{userCounts.faculty}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-500">Students</p>
            <p className="text-2xl font-bold text-green-600">{userCounts.student}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-gray-500">Visible Rows</p>
            <p className="text-2xl font-bold text-blue-600">{filteredUsers.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-4">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div className="md:col-span-2">
              <Label>Search Users</Label>
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search by name, email, or college ID"
                data-testid="users-search-input"
              />
            </div>
            <div>
              <Label>Role Filter</Label>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger data-testid="users-role-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="faculty">Faculty</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Department</Label>
              <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Year</Label>
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Years</SelectItem>
                  <SelectItem value="1">Year 1</SelectItem>
                  <SelectItem value="2">Year 2</SelectItem>
                  <SelectItem value="3">Year 3</SelectItem>
                  <SelectItem value="4">Year 4</SelectItem>
                  <SelectItem value="N/A">N/A</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end mt-3">
            <div className="md:col-span-2">
              <Label>Course</Label>
              <Select value={courseFilter} onValueChange={setCourseFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Courses</SelectItem>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name} (Year {c.year})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <Button variant="outline" onClick={handleExportUsersCsv} data-testid="users-export-button">
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>College ID</th>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Department</th>
              <th>Course</th>
              <th>Year</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
  {filteredUsers.map((user) => (
    <tr key={user.id} data-testid={`user-row-${user.college_id}`}>
      <td><span className="badge badge-info">{user.college_id}</span></td>
      
      {/* START OF MODIFIED SECTION */}
      <td>
        {user.role === 'student' ? (
          <Link 
            to={`/admin/students/${user.id}`} 
            className="text-blue-600 hover:underline font-medium"
          >
            {user.name}
          </Link>
        ) : (
          user.name
        )}
      </td>
      {/* END OF MODIFIED SECTION */}

      <td>{user.email}</td>
      <td>
        <span className={`badge ${user.role === 'admin' ? 'badge-danger' : user.role === 'faculty' ? 'badge-warning' : 'badge-success'}`}>
          {user.role}
        </span>
      </td>
      <td>{departmentNameMap[user.department_id || courseMap[user.course_id]?.department_id] || '-'}</td>
      <td>{courseMap[user.course_id]?.name || '-'}</td>
      <td>{courseMap[user.course_id]?.year || '-'}</td>
      <td>
        <div className="flex items-center gap-3">
          <button
            onClick={() => openEditUser(user)}
            className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            data-testid={`edit-user-${user.college_id}`}
          >
            Edit
          </button>
          <button
            onClick={() => handleDelete(user.id)}
            className="text-red-600 hover:text-red-800 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={user.id === currentUser?.id}
            title={user.id === currentUser?.id ? 'You cannot delete your own account' : 'Delete user'}
            data-testid={`remove-user-${user.college_id}`}
          >
            Remove
          </button>
        </div>
      </td>
    </tr>
  ))}
</tbody>
        </table>
      </div>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Update existing user details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>College ID</Label>
              <Input value={editCollegeId} onChange={(e) => setEditCollegeId(e.target.value)} />
            </div>
            <div>
              <Label>Full Name</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </div>
            <div>
              <Label>New Password</Label>
              <Input
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Required by current update API"
              />
            </div>
            <div>
              <Label>Role</Label>
              <Select value={editRole} onValueChange={setEditRole}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="faculty">Faculty</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Department</Label>
              <Select value={editDepartmentId || "unassigned"} onValueChange={(value) => setEditDepartmentId(value === "unassigned" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Not Assigned</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {editRole === 'student' && (
              <div>
                <Label>Course</Label>
                <Select value={editCourseId || "unassigned"} onValueChange={(value) => setEditCourseId(value === "unassigned" ? "" : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Not Assigned</SelectItem>
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <Button onClick={handleUpdateUser} className="w-full">Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StudentProfile() {
  const { studentId } = useParams(); // Gets the ID from the URL
  const [history, setHistory] = useState([]);
  const [student, setStudent] = useState(null);
  const [studentMeta, setStudentMeta] = useState({ department: 'N/A', course: 'N/A', year: 'N/A' });

  useEffect(() => {
    const fetchStudentData = async () => {
      try {
        const [historyRes, usersRes, departmentsRes, coursesRes] = await Promise.all([
          axiosInstance.get(`/admin/students/${studentId}/history`),
          axiosInstance.get('/admin/users'),
          axiosInstance.get('/admin/departments'),
          axiosInstance.get('/admin/courses')
        ]);

        setHistory(historyRes.data.history);
        setStudent(historyRes.data.student);

        const fullStudent = usersRes.data.find((u) => u.id === studentId);
        const course = coursesRes.data.find((c) => c.id === fullStudent?.course_id);
        const department = departmentsRes.data.find(
          (d) => d.id === (fullStudent?.department_id || course?.department_id)
        );
        setStudentMeta({
          department: department?.name || 'N/A',
          course: course?.name || 'N/A',
          year: course?.year || 'N/A'
        });
      } catch (error) {
        toast.error('Failed to load student history');
      }
    };
    fetchStudentData();
  }, [studentId]);

  if (!student) return <div className="p-8">Loading Student Profile...</div>;

  return (
    <div className="p-4">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{student.name}</h1>
          <p className="text-gray-500">Register No: {student.college_id}</p>
          <p className="text-sm text-gray-500 mt-1">
            Department: {studentMeta.department} | Course: {studentMeta.course} | Year: {studentMeta.year}
          </p>
        </div>
        <Button onClick={() => window.print()} variant="outline">Print Report</Button>
      </div>

      <div className="table-container bg-white rounded-lg shadow">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              <th className="p-4 text-left">Date</th>
              <th className="p-4 text-left">Subject</th>
              <th className="p-4 text-left">Status</th>
            </tr>
          </thead>

<tbody>
          {history.length > 0 ? (
            history.map((h, i) => (
              <tr key={i} className="border-b">
                <td className="p-2">{new Date(h.date).toLocaleDateString()}</td>
                <td className="p-2">{h.subject_name}</td>
                <td className="p-2">
                  <span className={
                    h.status === 'present'
                      ? 'text-green-600 font-bold'
                      : h.status === 'on_duty'
                        ? 'text-amber-600 font-bold'
                        : 'text-red-600 font-bold'
                  }>
                    {(h.status || 'absent').replace('_', ' ').toUpperCase()}
                  </span>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="3" className="text-center p-4 text-gray-500">
                No attendance records found for this student.
              </td>
            </tr>
          )}
        </tbody>

        </table>
      </div>
    </div>
  );
}

export default function AdminDashboard({ user, onLogout }) {
  return (
    <div className="dashboard-layout">
      <Sidebar user={user} onLogout={onLogout} />
      <div className="main-content">
        <GlobalStudentFinder />
        <Routes>
  <Route path="/" element={<Dashboard />} />
  <Route path="/departments" element={<Departments />} />
  <Route path="/departments/:departmentId" element={<DepartmentClassesView />} />
  <Route path="/departments/:departmentId/courses/:courseId" element={<DepartmentCourseStudentsView />} />
  <Route path="/courses" element={<Courses />} />
  <Route path="/subjects" element={<Subjects />} />
  <Route path="/users" element={<Users currentUser={user} />} />
  {/* NEW: Route for the individual student profile */}
  <Route path="/students/:studentId" element={<StudentProfile />} />
</Routes>
      </div>
    </div>
  );
}
