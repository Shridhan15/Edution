import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import StudentPortalPage from "./pages/StudentPortalPage";
import StudentProfile from "./pages/StudentProfile";
import Dashboard from "./pages/Dashboard";
import StudentList from "./pages/StudentList";
import Curriculum from "./pages/Curriculum";
import ClassDetails from "./pages/ClassDetails";
import Batches from "./pages/Batches";
import BatchDetails from "./pages/BatchDetails";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />

          {/* Authenticated (any role) */}
          <Route element={<ProtectedRoute allowMustChangePassword />}>
            <Route path="/change-password" element={<ChangePasswordPage />} />
          </Route>

          {/* Teacher-only routes */}
          <Route element={<ProtectedRoute allowedRoles={["TEACHER"]} />}>
            <Route path="/" element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="students" element={<StudentList />} />
              <Route path="students/:studentId" element={<StudentProfile />} />
              <Route path="curriculum" element={<Curriculum />} />
              <Route path="curriculum/:classId" element={<ClassDetails />} />
              <Route path="batches" element={<Batches />} />
              <Route path="batches/:batchId" element={<BatchDetails />} />
            </Route>
          </Route>

          {/* Student-only routes */}
          <Route element={<ProtectedRoute allowedRoles={["STUDENT"]} />}>
            <Route path="/student-portal" element={<StudentPortalPage />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
