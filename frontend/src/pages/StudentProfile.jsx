import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useStudent, useToggleStudentPortal } from "../hooks/useStudents";
import { useClasses } from "../hooks/useCurriculum";
import StudentHeader from "../components/student/StudentHeader";
import StudentContactCard from "../components/student/StudentContactCard";
import StudentTimeline from "../components/student/StudentTimeline";
import EditStudentModal from "../components/student/EditStudentModal";
import EnablePortalModal from "../components/student/EnablePortalModal";
import ResetPasswordModal from "../components/student/ResetPasswordModal";

export default function StudentProfile() {
  const { studentId } = useParams();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isPortalModalOpen, setIsPortalModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const { data: student, isLoading, error, refetch } = useStudent(studentId);
  const { data: classes = [] } = useClasses();
  const togglePortal = useToggleStudentPortal(studentId);

  if (isLoading)
    return <div className="p-8 text-gray-500">Loading profile...</div>;
  if (error)
    return <div className="p-8 text-red-500">Error: {error.message}</div>;

  const enrolledClass = classes.find((c) => c.id === student.class_id);
  const hasPortal = Boolean(student.user_id);
  const isPortalActive = student.portal_active !== false;

  const handleTogglePortal = () => {
    togglePortal.mutate(!isPortalActive, {
      onError: (err) => {
        alert(err.message || "Failed to update portal status");
      },
    });
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/students"
          className="text-sm text-blue-500 hover:underline inline-flex items-center gap-1"
        >
          &larr; Back to Students
        </Link>

        {hasPortal ? (
          <div className="flex items-center gap-2">
            {isPortalActive && (
              <button
                onClick={() => setIsResetModalOpen(true)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                Reset Password
              </button>
            )}

            <button
              onClick={handleTogglePortal}
              disabled={togglePortal.isPending}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
                isPortalActive
                  ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                  : "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
              }`}
            >
              {togglePortal.isPending
                ? "Updating..."
                : isPortalActive
                  ? "Disable Portal"
                  : "Re-enable Portal"}
            </button>
          </div>
        ) : (
          <button
            onClick={() => setIsPortalModalOpen(true)}
            className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 transition"
          >
            Enable Portal Access
          </button>
        )}
      </div>

      <StudentHeader
        student={student}
        className={enrolledClass?.name}
        onEditClick={() => setIsEditOpen(true)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <StudentContactCard student={student} />
        </div>
        <div className="lg:col-span-2">
          <StudentTimeline studentId={student.id} batches={student.batches} />
        </div>
      </div>

      <EditStudentModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        student={student}
      />

      <EnablePortalModal
        isOpen={isPortalModalOpen}
        onClose={() => setIsPortalModalOpen(false)}
        student={student}
        onSuccess={refetch}
      />

      <ResetPasswordModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        student={student}
      />
    </div>
  );
}
