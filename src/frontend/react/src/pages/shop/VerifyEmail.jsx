
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../../services/authService";

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("Đang xác nhận email...");

  useEffect(() => {
    let active = true;

    const confirmEmail = async () => {
      if (!token) {
        setStatus("error");
        setMessage("Link xác nhận không chứa token.");
        return;
      }

      try {
        const result = await verifyEmail(token);

        if (active) {
          setStatus("success");
          setMessage(result.message || "Xác thực email thành công!");
        }
      } catch (error) {
        if (active) {
          setStatus("error");
          setMessage(
            error.response?.data?.detail ||
            "Xác thực email thất bại. Link có thể đã hết hạn hoặc được sử dụng."
          );
        }
      }
    };

    confirmEmail();

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center rounded-xl shadow-lg p-8">
        {status === "loading" && (
          <div className="text-lg">{message}</div>
        )}

        {status === "success" && (
          <>
            <h1 className="text-2xl font-bold text-green-600 mb-4">
              Xác thực thành công!
            </h1>
            <p className="mb-6">{message}</p>
            <Link to="/login" className="text-blue-600 underline">
              Đăng nhập ngay
            </Link>
          </>
        )}

        {status === "error" && (
          <>
            <h1 className="text-2xl font-bold text-red-600 mb-4">
              Xác thực thất bại
            </h1>
            <p className="mb-6">{message}</p>
            <Link to="/" className="text-blue-600 underline">
              Quay về trang chủ
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
