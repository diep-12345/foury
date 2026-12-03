
import React, { useState } from "react";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  ArrowRight,
  Sparkles,
} from "lucide-react";

function Login({ onPreviewAdmin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    setMessage(
      "Giao diện đăng nhập đã sẵn sàng. Chức năng xác thực sẽ được kết nối với Backend sau."
    );
  };

  return (
    <div className="login-page">
      <section className="login-visual">
        <div className="login-visual-overlay" />

        <div className="login-brand">
          <span className="login-brand-mark">S.</span>
          <span>Soléa</span>
        </div>

        <div className="login-visual-content">
          <span className="login-eyebrow">
            <Sparkles size={15} />
            THE ART OF EVERYDAY STYLE
          </span>

          <h1>
            Elegance is
            <br />
            an attitude.
          </h1>

          <p>
            Khám phá phong cách riêng và trải nghiệm
            <br />
            thời trang theo cách của bạn.
          </p>
        </div>

        <div className="login-visual-footer">
          <span>TIMELESS STYLE · MODERN WOMAN</span>
          <span>© 2026 SOLÉA</span>
        </div>
      </section>

      <section className="login-form-section">
        <div className="login-form-wrapper">
          <div className="login-mobile-brand">
            <span className="login-brand-mark">S.</span>
            <span>Soléa</span>
          </div>

          <div className="login-heading">
            <span className="login-welcome">WELCOME BACK</span>
            <h2>Chào mừng trở lại!</h2>
            <p>
              Đăng nhập vào tài khoản Soléa của bạn
              để tiếp tục trải nghiệm.
            </p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-field">
              <label htmlFor="login-email">Email</label>
              <div className="login-input-wrapper">
                <Mail size={18} />
                <input
                  id="login-email"
                  type="email"
                  placeholder="Nhập địa chỉ email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setMessage("");
                  }}
                  required
                />
              </div>
            </div>

            <div className="login-field">
              <div className="login-label-row">
                <label htmlFor="login-password">Mật khẩu</label>
                <button
                  type="button"
                  className="login-forgot"
                  onClick={() =>
                    setMessage("Chức năng quên mật khẩu sẽ được bổ sung sau.")
                  }
                >
                  Quên mật khẩu?
                </button>
              </div>

              <div className="login-input-wrapper">
                <Lock size={18} />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setMessage("");
                  }}
                  required
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            <label className="login-remember">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              <span>Ghi nhớ đăng nhập</span>
            </label>

            {message && (
              <div className="login-message" role="status">
                {message}
              </div>
            )}

            <button type="submit" className="login-submit">
              Đăng nhập
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="login-divider">
            <span />
            <small>HOẶC</small>
            <span />
          </div>

          <p className="login-register">
            Chưa có tài khoản?{" "}
            <button
              type="button"
              onClick={() =>
                setMessage("Chức năng đăng ký sẽ được bổ sung sau.")
              }
            >
              Đăng ký ngay
            </button>
          </p>

          <div className="login-preview">
            <button type="button" onClick={onPreviewAdmin}>
              Xem trước giao diện quản trị
            </button>
            <span>
              Lối vào xem trước dành cho quá trình phát triển.
            </span>
          </div>

          <p className="login-copyright">
            © 2026 Soléa Fashion. All rights reserved.
          </p>
        </div>
      </section>
    </div>
  );
}

export default Login;
