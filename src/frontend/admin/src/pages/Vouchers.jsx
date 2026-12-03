import React, { useMemo, useState } from "react";
import {
  Ticket,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Tag,
  CalendarDays,
  Users,
} from "lucide-react";
import { formatCurrency } from "../data";

const initialVouchers = [
  {
    id: 1,
    code: "SOLEA10",
    description: "Giảm giá cho mọi đơn hàng",
    discountType: "percent",
    discountValue: 10,
    minOrder: 300000,
    usageLimit: 100,
    usedCount: 32,
    expiry: "2027-01-31",
  },
  {
    id: 2,
    code: "WELCOME15",
    description: "Ưu đãi dành cho khách hàng mới",
    discountType: "percent",
    discountValue: 15,
    minOrder: 500000,
    usageLimit: 50,
    usedCount: 18,
    expiry: "2027-02-28",
  },
  {
    id: 3,
    code: "FREESHIP",
    description: "Hỗ trợ phí vận chuyển",
    discountType: "fixed",
    discountValue: 30000,
    minOrder: 200000,
    usageLimit: 200,
    usedCount: 145,
    expiry: "2026-12-31",
  },
  {
    id: 4,
    code: "SOLEA20",
    description: "Ưu đãi mua sắm cuối năm",
    discountType: "percent",
    discountValue: 20,
    minOrder: 800000,
    usageLimit: 30,
    usedCount: 30,
    expiry: "2026-11-30",
  },
];

function formatDate(date) {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("vi-VN");
}

function getVoucherStatus(voucher) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiryDate = new Date(`${voucher.expiry}T00:00:00`);

  if (expiryDate < today) return "expired";
  if (voucher.usedCount >= voucher.usageLimit) return "used";
  return "active";
}

function Vouchers() {
  const [vouchers, setVouchers] = useState(initialVouchers);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState(null);

  const emptyForm = {
    code: "",
    description: "",
    discountType: "percent",
    discountValue: "",
    minOrder: "",
    usageLimit: "",
    expiry: "",
  };

  const [form, setForm] = useState(emptyForm);

  const filteredVouchers = useMemo(() => {
    return vouchers.filter((voucher) => {
      const keyword = searchTerm.trim().toLowerCase();
      const matchesSearch =
        voucher.code.toLowerCase().includes(keyword) ||
        voucher.description.toLowerCase().includes(keyword);

      const status = getVoucherStatus(voucher);
      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [vouchers, searchTerm, statusFilter]);

  const activeCount = vouchers.filter(
    (voucher) => getVoucherStatus(voucher) === "active"
  ).length;

  const totalUsage = vouchers.reduce(
    (sum, voucher) => sum + voucher.usedCount,
    0
  );

  const openAddModal = () => {
    setEditingVoucher(null);
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEditModal = (voucher) => {
    setEditingVoucher(voucher);
    setForm({
      code: voucher.code,
      description: voucher.description,
      discountType: voucher.discountType,
      discountValue: String(voucher.discountValue),
      minOrder: String(voucher.minOrder),
      usageLimit: String(voucher.usageLimit),
      expiry: voucher.expiry,
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingVoucher(null);
    setForm(emptyForm);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const code = form.code.trim().toUpperCase();

    if (!code || !form.description.trim() || !form.expiry) {
      alert("Vui lòng nhập đầy đủ thông tin mã giảm giá.");
      return;
    }

    const duplicate = vouchers.some(
      (voucher) =>
        voucher.code.toLowerCase() === code.toLowerCase() &&
        voucher.id !== editingVoucher?.id
    );

    if (duplicate) {
      alert("Mã giảm giá này đã tồn tại.");
      return;
    }

    const discountValue = Number(form.discountValue);
    const minOrder = Number(form.minOrder);
    const usageLimit = Number(form.usageLimit);

    if (
      !Number.isFinite(discountValue) ||
      discountValue <= 0 ||
      !Number.isFinite(minOrder) ||
      minOrder < 0 ||
      !Number.isInteger(usageLimit) ||
      usageLimit <= 0
    ) {
      alert("Vui lòng kiểm tra giá trị giảm, đơn tối thiểu và lượt sử dụng.");
      return;
    }

    if (form.discountType === "percent" && discountValue > 100) {
      alert("Mức giảm theo phần trăm không được vượt quá 100%.");
      return;
    }

    const voucherData = {
      code,
      description: form.description.trim(),
      discountType: form.discountType,
      discountValue,
      minOrder,
      usageLimit,
      expiry: form.expiry,
    };

    if (editingVoucher) {
      setVouchers((current) =>
        current.map((voucher) =>
          voucher.id === editingVoucher.id
            ? { ...voucher, ...voucherData }
            : voucher
        )
      );
    } else {
      setVouchers((current) => [
        ...current,
        {
          id: Date.now(),
          ...voucherData,
          usedCount: 0,
        },
      ]);
    }

    closeModal();
  };

  const handleDelete = (voucher) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa mã ${voucher.code}?`
    );

    if (!confirmed) return;

    setVouchers((current) =>
      current.filter((item) => item.id !== voucher.id)
    );
  };

  const summaryCards = [
    {
      title: "Tổng mã giảm giá",
      value: vouchers.length,
      description: "Mã đang được quản lý",
      icon: Ticket,
    },
    {
      title: "Mã đang hoạt động",
      value: activeCount,
      description: "Còn hạn và còn lượt sử dụng",
      icon: Tag,
    },
    {
      title: "Lượt sử dụng",
      value: totalUsage,
      description: "Tổng lượt sử dụng các mã",
      icon: Users,
    },
  ];

  return (
    <div className="vouchers-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">QUẢN LÝ KHUYẾN MÃI</p>
          <h2>Mã giảm giá</h2>
          <p>Tạo và quản lý các chương trình ưu đãi của Soléa.</p>
        </div>

        <button className="primary-button" onClick={openAddModal}>
          <Plus size={17} />
          Thêm mã giảm giá
        </button>
      </div>

      <div className="vouchers-summary">
        {summaryCards.map((item) => {
          const Icon = item.icon;

          return (
            <div className="vouchers-summary-card" key={item.title}>
              <div className="vouchers-summary-top">
                <span>{item.title}</span>
                <div className="vouchers-summary-icon">
                  <Icon size={19} />
                </div>
              </div>
              <h3>{item.value}</h3>
              <p>{item.description}</p>
            </div>
          );
        })}
      </div>

      <section className="vouchers-table-container">
        <div className="vouchers-toolbar">
          <div>
            <h3>Danh sách mã giảm giá</h3>
            <p>Quản lý mã ưu đãi và theo dõi lượt sử dụng.</p>
          </div>

          <div className="vouchers-filters">
            <div className="vouchers-search">
              <Search size={17} />
              <input
                type="text"
                placeholder="Tìm mã giảm giá..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Lọc trạng thái mã giảm giá"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="expired">Đã hết hạn</option>
              <option value="used">Đã hết lượt</option>
            </select>
          </div>
        </div>

        {filteredVouchers.length > 0 ? (
          <div className="table-responsive">
            <table className="vouchers-table">
              <thead>
                <tr>
                  <th>Mã giảm giá</th>
                  <th>Mức giảm</th>
                  <th>Đơn tối thiểu</th>
                  <th>Lượt sử dụng</th>
                  <th>Ngày hết hạn</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredVouchers.map((voucher) => {
                  const status = getVoucherStatus(voucher);

                  return (
                    <tr key={voucher.id}>
                      <td>
                        <div className="voucher-code-cell">
                          <strong>{voucher.code}</strong>
                          <span>{voucher.description}</span>
                        </div>
                      </td>

                      <td className="voucher-discount">
                        {voucher.discountType === "percent"
                          ? `-${voucher.discountValue}%`
                          : `-${formatCurrency(voucher.discountValue)}`}
                      </td>

                      <td>{formatCurrency(voucher.minOrder)}</td>

                      <td>
                        <div className="voucher-usage">
                          <span>
                            {voucher.usedCount}/{voucher.usageLimit}
                          </span>
                          <div className="voucher-progress">
                            <span
                              style={{
                                width: `${Math.min(
                                  100,
                                  (voucher.usedCount / voucher.usageLimit) *
                                    100
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      <td>{formatDate(voucher.expiry)}</td>

                      <td>
                        <span className={`voucher-status ${status}`}>
                          {status === "active"
                            ? "Đang hoạt động"
                            : status === "expired"
                              ? "Đã hết hạn"
                              : "Đã hết lượt"}
                        </span>
                      </td>

                      <td>
                        <div className="voucher-actions">
                          <button
                            type="button"
                            aria-label={`Sửa ${voucher.code}`}
                            title="Chỉnh sửa"
                            onClick={() => openEditModal(voucher)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="delete"
                            aria-label={`Xóa ${voucher.code}`}
                            title="Xóa mã"
                            onClick={() => handleDelete(voucher)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="vouchers-empty">
            <Ticket size={34} />
            <h3>Không tìm thấy mã giảm giá</h3>
            <p>Thử thay đổi từ khóa hoặc trạng thái lọc.</p>
          </div>
        )}
      </section>

      {isModalOpen && (
        <div className="voucher-modal-backdrop" onMouseDown={closeModal}>
          <div
            className="voucher-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="voucher-modal-heading">
              <div>
                <h3>
                  {editingVoucher ? "Chỉnh sửa mã giảm giá" : "Thêm mã giảm giá"}
                </h3>
                <p>Nhập thông tin chương trình ưu đãi.</p>
              </div>

              <button
                type="button"
                className="voucher-modal-close"
                onClick={closeModal}
                aria-label="Đóng"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="voucher-form-group">
                <label htmlFor="voucher-code">Mã giảm giá</label>
                <input
                  id="voucher-code"
                  name="code"
                  value={form.code}
                  onChange={handleChange}
                  placeholder="Ví dụ: SOLEA10"
                  required
                />
              </div>

              <div className="voucher-form-group">
                <label htmlFor="voucher-description">Mô tả</label>
                <input
                  id="voucher-description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Mô tả chương trình ưu đãi"
                  required
                />
              </div>

              <div className="voucher-form-row">
                <div className="voucher-form-group">
                  <label htmlFor="voucher-type">Loại giảm giá</label>
                  <select
                    id="voucher-type"
                    name="discountType"
                    value={form.discountType}
                    onChange={handleChange}
                  >
                    <option value="percent">Theo phần trăm (%)</option>
                    <option value="fixed">Theo số tiền (VNĐ)</option>
                  </select>
                </div>

                <div className="voucher-form-group">
                  <label htmlFor="voucher-value">Giá trị giảm</label>
                  <input
                    id="voucher-value"
                    name="discountValue"
                    type="number"
                    min="1"
                    step="1"
                    value={form.discountValue}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="voucher-form-row">
                <div className="voucher-form-group">
                  <label htmlFor="voucher-min-order">
                    Đơn hàng tối thiểu (VNĐ)
                  </label>
                  <input
                    id="voucher-min-order"
                    name="minOrder"
                    type="number"
                    min="0"
                    value={form.minOrder}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="voucher-form-group">
                  <label htmlFor="voucher-limit">Giới hạn lượt dùng</label>
                  <input
                    id="voucher-limit"
                    name="usageLimit"
                    type="number"
                    min="1"
                    step="1"
                    value={form.usageLimit}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="voucher-form-group">
                <label htmlFor="voucher-expiry">Ngày hết hạn</label>
                <div className="voucher-date-input">
                  <CalendarDays size={17} />
                  <input
                    id="voucher-expiry"
                    name="expiry"
                    type="date"
                    value={form.expiry}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="voucher-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeModal}
                >
                  Hủy
                </button>
                <button type="submit" className="primary-button">
                  {editingVoucher ? "Lưu thay đổi" : "Tạo mã giảm giá"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Vouchers;