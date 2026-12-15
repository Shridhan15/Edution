import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useStudent } from "../hooks/useStudents";
import { useClasses } from "../hooks/useCurriculum";
import StudentContactCard from "../components/student/StudentContactCard";
import StudentTimeline from "../components/student/StudentTimeline";

export default function StudentPortalPage() {
  const { user, logout } = useAuth();
  const { data: student, isLoading, error } = useStudent(user?.student_id);
  const { data: classes = [] } = useClasses();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-500">
        Loading your portal...
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4">
        <p className="text-red-600 text-sm">
          {error?.message || "Could not load student profile."}
        </p>
        <button
          onClick={logout}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
        >
          Sign out
        </button>
      </div>
    );
  }

  const enrolledClass = classes.find((c) => c.id === student.class_id);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navbar */}
      <header className="bg-white border-b border-gray-200 px-8 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-900">Student Portal</h1>
          <p className="text-xs text-gray-500">{user?.email}</p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/change-password"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            Change Password
          </Link>
          <button
            onClick={logout}
            className="rounded-lg border border-gray-300 px-3.5 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 transition"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto p-8 space-y-6">
        {/* Read-only Student Banner */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 flex items-center gap-4">
          {student.photo_url ? (
            <img
              src={student.photo_url}
              alt={student.full_name || student.name}
              className="h-16 w-16 rounded-full object-cover border border-gray-200"
            />
          ) : (
            <div className="h-16 w-16 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xl font-bold">
              {(student.full_name || student.name || "S")[0].toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {student.full_name || student.name}
            </h2>
            {enrolledClass?.name && (
              <p className="text-sm text-gray-500">{enrolledClass.name}</p>
            )}
          </div>
        </div>

        {/* Reused Student Info & Timeline (Attendance, Tests, Remedial Sheets) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <StudentContactCard student={student} />
          </div>
          <div className="lg:col-span-2">
            <StudentTimeline studentId={student.id} batches={student.batches} />
          </div>
        </div>
      </main>
    </div>
  );
}
