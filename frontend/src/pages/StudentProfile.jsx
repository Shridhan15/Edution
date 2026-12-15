import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useStudent } from "../hooks/useStudents";
import { useClasses } from "../hooks/useCurriculum";
import StudentHeader from "../components/student/StudentHeader";
import StudentContactCard from "../components/student/StudentContactCard";
import StudentTimeline from "../components/student/StudentTimeline";
import EditStudentModal from "../components/student/EditStudentModal";
import EnablePortalModal from "../components/student/EnablePortalModal";

export default function StudentProfile() {
  const { studentId } = useParams();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isPortalModalOpen, setIsPortalModalOpen] = useState(false);

  const { data: student, isLoading, error, refetch } = useStudent(studentId);
  const { data: classes = [] } = useClasses();

  if (isLoading)
    return <div className="p-8 text-gray-500">Loading profile...</div>;
  if (error)
    return <div className="p-8 text-red-500">Error: {error.message}</div>;

  const enrolledClass = classes.find((c) => c.id === student.class_id);

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/students"
          className="text-sm text-blue-500 hover:underline inline-flex items-center gap-1"
        >
          &larr; Back to Students
        </Link>

        {student.user_id ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 border border-green-200 px-3 py-1 text-xs font-medium text-green-700">
            <span className="h-2 w-2 rounded-full bg-green-500" />
            Portal Active
          </span>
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
    </div>
  );
}
