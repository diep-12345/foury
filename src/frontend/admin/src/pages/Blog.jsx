import React, { useMemo, useState } from "react";
import {
  FileText,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Eye,
  CalendarDays,
} from "lucide-react";

const initialPosts = [
  {
    id: 1,
    title: "Bí quyết phối đồ thanh lịch mỗi ngày",
    category: "Phong cách",
    excerpt: "Gợi ý những cách phối trang phục đơn giản nhưng vẫn tinh tế.",
    content:
      "Lựa chọn những trang phục có kiểu dáng cơ bản, màu sắc hài hòa và chất liệu phù hợp sẽ giúp bạn xây dựng phong cách thanh lịch mỗi ngày.",
    author: "Admin Soléa",
    date: "2026-11-28",
    status: "published",
  },
  {
    id: 2,
    title: "Xu hướng thời trang nữ mùa đông",
    category: "Xu hướng",
    excerpt: "Khám phá những item đáng chú ý trong mùa đông năm nay.",
    content:
      "Áo cardigan, áo khoác dáng dài và các gam màu trung tính là những lựa chọn dễ ứng dụng trong tủ đồ mùa đông.",
    author: "Admin Soléa",
    date: "2026-11-25",
    status: "published",
  },
  {
    id: 3,
    title: "Cách bảo quản quần áo đúng cách",
    category: "Mẹo thời trang",
    excerpt: "Một số lưu ý giúp trang phục luôn bền đẹp theo thời gian.",
    content:
      "Phân loại quần áo trước khi giặt, đọc kỹ hướng dẫn bảo quản và tránh phơi trực tiếp dưới nắng gắt là những cách đơn giản giúp trang phục bền hơn.",
    author: "Admin Soléa",
    date: "2026-11-30",
    status: "draft",
  },
];

function formatDate(date) {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function Blog() {
  const [posts, setPosts] = useState(initialPosts);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);

  const emptyForm = {
    title: "",
    category: "Phong cách",
    excerpt: "",
    content: "",
    author: "Admin Soléa",
    date: new Date().toISOString().slice(0, 10),
    status: "draft",
  };

  const [form, setForm] = useState(emptyForm);

  const filteredPosts = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    return posts.filter((post) => {
      const matchesSearch =
        post.title.toLowerCase().includes(keyword) ||
        post.category.toLowerCase().includes(keyword);

      const matchesStatus =
        statusFilter === "all" || post.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [posts, searchTerm, statusFilter]);

  const publishedCount = posts.filter(
    (post) => post.status === "published"
  ).length;

  const draftCount = posts.filter(
    (post) => post.status === "draft"
  ).length;

  const openAddModal = () => {
    setEditingPost(null);
    setForm({
      ...emptyForm,
      date: new Date().toISOString().slice(0, 10),
    });
    setIsModalOpen(true);
  };

  const openEditModal = (post) => {
    setEditingPost(post);
    setForm({
      title: post.title,
      category: post.category,
      excerpt: post.excerpt,
      content: post.content,
      author: post.author,
      date: post.date,
      status: post.status,
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingPost(null);
    setForm(emptyForm);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (
      !form.title.trim() ||
      !form.excerpt.trim() ||
      !form.content.trim() ||
      !form.date
    ) {
      alert("Vui lòng nhập đầy đủ thông tin bài viết.");
      return;
    }

    const postData = {
      title: form.title.trim(),
      category: form.category,
      excerpt: form.excerpt.trim(),
      content: form.content.trim(),
      author: form.author.trim() || "Admin Soléa",
      date: form.date,
      status: form.status,
    };

    if (editingPost) {
      setPosts((current) =>
        current.map((post) =>
          post.id === editingPost.id ? { ...post, ...postData } : post
        )
      );
    } else {
      setPosts((current) => [
        {
          id: Date.now(),
          ...postData,
        },
        ...current,
      ]);
    }

    closeModal();
  };

  const handleDelete = (post) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa bài viết "${post.title}"?`
    );

    if (!confirmed) return;

    setPosts((current) => current.filter((item) => item.id !== post.id));
  };

  const summaryCards = [
    {
      title: "Tổng bài viết",
      value: posts.length,
      description: "Tất cả bài viết",
      icon: FileText,
    },
    {
      title: "Đã xuất bản",
      value: publishedCount,
      description: "Bài viết đang hiển thị",
      icon: Eye,
    },
    {
      title: "Bản nháp",
      value: draftCount,
      description: "Bài viết chưa xuất bản",
      icon: Pencil,
    },
  ];

  return (
    <div className="blog-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">QUẢN LÝ NỘI DUNG</p>
          <h2>Bài viết</h2>
          <p>Quản lý các bài viết và nội dung thời trang của Soléa.</p>
        </div>

        <button className="primary-button" onClick={openAddModal}>
          <Plus size={17} />
          Thêm bài viết
        </button>
      </div>

      <div className="blog-summary">
        {summaryCards.map((item) => {
          const Icon = item.icon;

          return (
            <div className="blog-summary-card" key={item.title}>
              <div className="blog-summary-top">
                <span>{item.title}</span>
                <div className="blog-summary-icon">
                  <Icon size={19} />
                </div>
              </div>
              <h3>{item.value}</h3>
              <p>{item.description}</p>
            </div>
          );
        })}
      </div>

      <section className="blog-table-container">
        <div className="blog-toolbar">
          <div>
            <h3>Danh sách bài viết</h3>
            <p>
              Hiển thị {filteredPosts.length} trên {posts.length} bài viết
            </p>
          </div>

          <div className="blog-filters">
            <div className="blog-search">
              <Search size={17} />
              <input
                type="text"
                placeholder="Tìm kiếm bài viết..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Lọc trạng thái bài viết"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="published">Đã xuất bản</option>
              <option value="draft">Bản nháp</option>
            </select>
          </div>
        </div>

        {filteredPosts.length > 0 ? (
          <div className="table-responsive">
            <table className="blog-table">
              <thead>
                <tr>
                  <th>Tiêu đề bài viết</th>
                  <th>Danh mục</th>
                  <th>Tác giả</th>
                  <th>Ngày đăng</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredPosts.map((post) => (
                  <tr key={post.id}>
                    <td>
                      <div className="blog-title-cell">
                        <strong>{post.title}</strong>
                        <span>{post.excerpt}</span>
                      </div>
                    </td>

                    <td>
                      <span className="blog-category">{post.category}</span>
                    </td>

                    <td>{post.author}</td>

                    <td>{formatDate(post.date)}</td>

                    <td>
                      <span
                        className={`blog-status ${
                          post.status === "published" ? "published" : "draft"
                        }`}
                      >
                        {post.status === "published"
                          ? "Đã xuất bản"
                          : "Bản nháp"}
                      </span>
                    </td>

                    <td>
                      <div className="blog-actions">
                        <button
                          type="button"
                          title="Chỉnh sửa"
                          aria-label={`Sửa ${post.title}`}
                          onClick={() => openEditModal(post)}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          className="delete"
                          title="Xóa bài viết"
                          aria-label={`Xóa ${post.title}`}
                          onClick={() => handleDelete(post)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="blog-empty">
            <FileText size={34} />
            <h3>Không tìm thấy bài viết</h3>
            <p>Thử thay đổi từ khóa hoặc trạng thái lọc.</p>
          </div>
        )}
      </section>

      {isModalOpen && (
        <div className="blog-modal-backdrop" onMouseDown={closeModal}>
          <div
            className="blog-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="blog-modal-heading">
              <div>
                <h3>
                  {editingPost ? "Chỉnh sửa bài viết" : "Thêm bài viết mới"}
                </h3>
                <p>Nhập nội dung bài viết cho cửa hàng Soléa.</p>
              </div>

              <button
                type="button"
                className="blog-modal-close"
                onClick={closeModal}
                aria-label="Đóng"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="blog-form-group">
                <label htmlFor="blog-title">Tiêu đề bài viết</label>
                <input
                  id="blog-title"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Nhập tiêu đề bài viết"
                  required
                />
              </div>

              <div className="blog-form-row">
                <div className="blog-form-group">
                  <label htmlFor="blog-category">Danh mục</label>
                  <select
                    id="blog-category"
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                  >
                    <option>Phong cách</option>
                    <option>Xu hướng</option>
                    <option>Mẹo thời trang</option>
                    <option>Tin tức</option>
                  </select>
                </div>

                <div className="blog-form-group">
                  <label htmlFor="blog-author">Tác giả</label>
                  <input
                    id="blog-author"
                    name="author"
                    value={form.author}
                    onChange={handleChange}
                    placeholder="Tên tác giả"
                  />
                </div>
              </div>

              <div className="blog-form-group">
                <label htmlFor="blog-excerpt">Mô tả ngắn</label>
                <textarea
                  id="blog-excerpt"
                  name="excerpt"
                  value={form.excerpt}
                  onChange={handleChange}
                  placeholder="Viết phần giới thiệu ngắn cho bài viết"
                  rows={2}
                  required
                />
              </div>

              <div className="blog-form-group">
                <label htmlFor="blog-content">Nội dung</label>
                <textarea
                  id="blog-content"
                  name="content"
                  value={form.content}
                  onChange={handleChange}
                  placeholder="Nhập nội dung bài viết"
                  rows={5}
                  required
                />
              </div>

              <div className="blog-form-row">
                <div className="blog-form-group">
                  <label htmlFor="blog-date">Ngày đăng</label>
                  <input
                    id="blog-date"
                    name="date"
                    type="date"
                    value={form.date}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="blog-form-group">
                  <label htmlFor="blog-status">Trạng thái</label>
                  <select
                    id="blog-status"
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                  >
                    <option value="draft">Bản nháp</option>
                    <option value="published">Xuất bản</option>
                  </select>
                </div>
              </div>

              <div className="blog-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeModal}
                >
                  Hủy
                </button>

                <button type="submit" className="primary-button">
                  {editingPost ? "Lưu thay đổi" : "Tạo bài viết"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Blog;