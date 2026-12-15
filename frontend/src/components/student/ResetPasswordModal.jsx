import { useState } from "react";
import { resetStudentPortalPassword } from "../../api/studentApi";

export default function ResetPasswordModal({ isOpen, onClose, student }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [credentials, setCredentials] = useState(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setError("");
    setSubmitting(true);
    try {
      const res = await resetStudentPortalPassword(student.id);
      setCredentials(res);
    } catch (err) {
      setError(err.message || "Failed to reset password");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!credentials) return;
    const text = `Email: ${credentials.email}\nTemporary Password: ${credentials.temp_password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    setError("");
    setCredentials(null);
    setCopied(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Reset Student Password
          </h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            &times;
          </button>
        </div>

        {!credentials ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Generate a new temporary password for{" "}
              <span className="font-medium text-gray-900">
                {student.full_name || student.name}
              </span>
              ? Their current password will stop working immediately, and they
              will be prompted to set a new one on next login.
            </p>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? "Resetting..." : "Generate Temp Password"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-800">
              Password reset! Share these credentials now—the temporary password
              won&apos;t be shown again.
            </div>

            <div className="rounded-lg bg-gray-50 border border-gray-200 p-4 space-y-2 text-sm">
              <div>
                <span className="text-gray-500">Email: </span>
                <span className="font-mono font-medium text-gray-900">
                  {credentials.email}
                </span>
              </div>
              <div>
                <span className="text-gray-500">Temp Password: </span>
                <span className="font-mono font-semibold text-gray-900">
                  {credentials.temp_password}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                {copied ? "Copied!" : "Copy Credentials"}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
