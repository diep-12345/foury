
import React, { useState } from "react";
import {
  Store,
  UserRound,
  Bell,
  Save,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
} from "lucide-react";

const initialSettings = {
  storeName: "Soléa Fashion",
  email: "contact@solea.vn",
  phone: "0901234567",
  address: "Hà Nội, Việt Nam",
  adminName: "Quản trị viên",
  adminEmail: "admin@solea.vn",
  orderNotification: true,
  inventoryNotification: true,
  reviewNotification: false,
};

function Settings() {
  const [settings, setSettings] = useState(initialSettings);
  const [saved, setSaved] = useState(false);

  const handleChange = (field, value) => {
    setSettings((prev) => ({
      ...prev,
      [field]: value,
    }));
    setSaved(false);
  };

  const handleSave = (event) => {
    event.preventDefault();
    setSaved(true);
  };

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <div>
          <h1>Cài đặt</h1>
          <p>Quản lý thông tin cửa hàng và tùy chỉnh hệ thống.</p>
        </div>
      </div>

      <form onSubmit={handleSave}>
        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-icon">
              <Store size={20} />
            </div>
            <div>
              <h2>Thông tin cửa hàng</h2>
              <p>Thông tin cơ bản của cửa hàng Soléa.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <div className="settings-field">
              <label>Tên cửa hàng</label>
              <input
                value={settings.storeName}
                onChange={(e) =>
                  handleChange("storeName", e.target.value)
                }
                required
              />
            </div>

            <div className="settings-field">
              <label>Email liên hệ</label>
              <div className="settings-input-icon">
                <Mail size={17} />
                <input
                  type="email"
                  value={settings.email}
                  onChange={(e) =>
                    handleChange("email", e.target.value)
                  }
                  required
                />
              </div>
            </div>

            <div className="settings-field">
              <label>Số điện thoại</label>
              <div className="settings-input-icon">
                <Phone size={17} />
                <input
                  value={settings.phone}
                  onChange={(e) =>
                    handleChange("phone", e.target.value)
                  }
                  required
                />
              </div>
            </div>

            <div className="settings-field">
              <label>Địa chỉ</label>
              <div className="settings-input-icon">
                <MapPin size={17} />
                <input
                  value={settings.address}
                  onChange={(e) =>
                    handleChange("address", e.target.value)
                  }
                  required
                />
              </div>
            </div>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-icon">
              <UserRound size={20} />
            </div>
            <div>
              <h2>Tài khoản quản trị</h2>
              <p>Thông tin người quản lý hệ thống.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <div className="settings-field">
              <label>Họ và tên</label>
              <input
                value={settings.adminName}
                onChange={(e) =>
                  handleChange("adminName", e.target.value)
                }
                required
              />
            </div>

            <div className="settings-field">
              <label>Email quản trị</label>
              <input
                type="email"
                value={settings.adminEmail}
                onChange={(e) =>
                  handleChange("adminEmail", e.target.value)
                }
                required
              />
            </div>
          </div>

          <div className="settings-security-note">
            <ShieldCheck size={18} />
            <span>
              Đây là thông tin tài khoản hiển thị trong giao diện quản trị.
            </span>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-icon">
              <Bell size={20} />
            </div>
            <div>
              <h2>Thông báo</h2>
              <p>Tùy chỉnh những thông báo muốn nhận.</p>
            </div>
          </div>

          <div className="settings-notifications">
            <label className="settings-toggle-row">
              <span>
                <strong>Đơn hàng mới</strong>
                <small>Thông báo khi cửa hàng có đơn hàng mới.</small>
              </span>
              <input
                type="checkbox"
                checked={settings.orderNotification}
                onChange={(e) =>
                  handleChange("orderNotification", e.target.checked)
                }
              />
            </label>

            <label className="settings-toggle-row">
              <span>
                <strong>Sản phẩm sắp hết hàng</strong>
                <small>Thông báo khi số lượng tồn kho xuống thấp.</small>
              </span>
              <input
                type="checkbox"
                checked={settings.inventoryNotification}
                onChange={(e) =>
                  handleChange("inventoryNotification", e.target.checked)
                }
              />
            </label>

            <label className="settings-toggle-row">
              <span>
                <strong>Đánh giá mới</strong>
                <small>Thông báo khi khách hàng gửi đánh giá.</small>
              </span>
              <input
                type="checkbox"
                checked={settings.reviewNotification}
                onChange={(e) =>
                  handleChange("reviewNotification", e.target.checked)
                }
              />
            </label>
          </div>
        </section>

        <div className="settings-actions">
          {saved && (
            <span className="settings-saved-message">
              Đã cập nhật thông tin trên giao diện.
            </span>
          )}
          <button type="submit" className="settings-save-button">
            <Save size={17} />
            Lưu thay đổi
          </button>
        </div>
      </form>
    </div>
  );
}

export default Settings;
