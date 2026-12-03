import React, { useMemo, useState } from "react";
import {
  Star,
  Search,
  Eye,
  EyeOff,
  Trash2,
  MessageSquare,
  Users,
} from "lucide-react";

const initialReviews = [
  {
    id: 1,
    customer: "Nguyễn Minh Anh",
    product: "Váy hoa nhí dáng dài",
    rating: 5,
    content: "Sản phẩm đẹp, chất vải mềm và mặc rất thoải mái.",
    date: "2026-11-28",
    visible: true,
  },
  {
    id: 2,
    customer: "Trần Thu Hà",
    product: "Áo blouse cổ nơ",
    rating: 4,
    content: "Áo xinh, kiểu dáng thanh lịch. Đóng gói cẩn thận.",
    date: "2026-11-27",
    visible: true,
  },
  {
    id: 3,
    customer: "Lê Ngọc Mai",
    product: "Quần ống rộng basic",
    rating: 3,
    content: "Kiểu dáng ổn, nhưng mình thấy cần chú ý hơn về kích thước.",
    date: "2026-11-26",
    visible: false,
  },
  {
    id: 4,
    customer: "Phạm Khánh Linh",
    product: "Chân váy chữ A",
    rating: 5,
    content: "Rất hài lòng, sản phẩm giống hình và giao hàng nhanh.",
    date: "2026-11-25",
    visible: true,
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

function ReviewStars({ rating }) {
  return (
    <div className="review-stars" aria-label={`${rating} trên 5 sao`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          size={15}
          fill={index < rating ? "currentColor" : "none"}
        />
      ))}
    </div>
  );
}

function Reviews() {
  const [reviews, setReviews] = useState(initialReviews);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredReviews = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    return reviews.filter((review) => {
      const matchesSearch = [
        review.customer,
        review.product,
        review.content,
      ].some((value) => value.toLowerCase().includes(keyword));

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "visible" && review.visible) ||
        (statusFilter === "hidden" && !review.visible);

      return matchesSearch && matchesStatus;
    });
  }, [reviews, searchTerm, statusFilter]);

  const visibleReviews = reviews.filter((review) => review.visible).length;
  const hiddenReviews = reviews.length - visibleReviews;

  const averageRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, review) => sum + review.rating, 0) /
          reviews.length
        ).toFixed(1)
      : "0.0";

  const toggleVisibility = (reviewId) => {
    setReviews((current) =>
      current.map((review) =>
        review.id === reviewId
          ? { ...review, visible: !review.visible }
          : review
      )
    );
  };

  const handleDelete = (review) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa đánh giá của ${review.customer}?`
    );

    if (!confirmed) return;

    setReviews((current) =>
      current.filter((item) => item.id !== review.id)
    );
  };

  const summaryCards = [
    {
      title: "Tổng đánh giá",
      value: reviews.length,
      description: "Tất cả đánh giá hiện có",
      icon: MessageSquare,
    },
    {
      title: "Điểm trung bình",
      value: `${averageRating}/5`,
      description: "Dựa trên tất cả đánh giá",
      icon: Star,
    },
    {
      title: "Đang hiển thị",
      value: visibleReviews,
      description: "Khách hàng có thể xem",
      icon: Eye,
    },
    {
      title: "Đang ẩn",
      value: hiddenReviews,
      description: "Chưa hiển thị công khai",
      icon: EyeOff,
    },
  ];

  return (
    <div className="reviews-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">QUẢN LÝ PHẢN HỒI</p>
          <h2>Đánh giá sản phẩm</h2>
          <p>Theo dõi và quản lý nhận xét của khách hàng về sản phẩm.</p>
        </div>
      </div>

      <div className="reviews-summary">
        {summaryCards.map((item) => {
          const Icon = item.icon;

          return (
            <div className="reviews-summary-card" key={item.title}>
              <div className="reviews-summary-top">
                <span>{item.title}</span>
                <div className="reviews-summary-icon">
                  <Icon size={19} />
                </div>
              </div>

              <h3>{item.value}</h3>
              <p>{item.description}</p>
            </div>
          );
        })}
      </div>

      <section className="reviews-table-container">
        <div className="reviews-toolbar">
          <div>
            <h3>Danh sách đánh giá</h3>
            <p>
              Hiển thị {filteredReviews.length} trên {reviews.length} đánh giá
            </p>
          </div>

          <div className="reviews-filters">
            <div className="reviews-search">
              <Search size={17} />
              <input
                type="text"
                placeholder="Tìm khách hàng, sản phẩm..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Lọc trạng thái đánh giá"
            >
              <option value="all">Tất cả đánh giá</option>
              <option value="visible">Đang hiển thị</option>
              <option value="hidden">Đang ẩn</option>
            </select>
          </div>
        </div>

        {filteredReviews.length > 0 ? (
          <div className="table-responsive">
            <table className="reviews-table">
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Sản phẩm</th>
                  <th>Đánh giá</th>
                  <th>Nội dung</th>
                  <th>Ngày gửi</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredReviews.map((review) => (
                  <tr key={review.id}>
                    <td>
                      <div className="review-customer">
                        <div className="review-avatar">
                          {review.customer.charAt(0).toUpperCase()}
                        </div>
                        <strong>{review.customer}</strong>
                      </div>
                    </td>

                    <td className="review-product">{review.product}</td>

                    <td>
                      <ReviewStars rating={review.rating} />
                    </td>

                    <td className="review-content">{review.content}</td>

                    <td>{formatDate(review.date)}</td>

                    <td>
                      <span
                        className={`review-status ${
                          review.visible ? "visible" : "hidden"
                        }`}
                      >
                        {review.visible ? "Đang hiển thị" : "Đang ẩn"}
                      </span>
                    </td>

                    <td>
                      <div className="review-actions">
                        <button
                          type="button"
                          title={
                            review.visible ? "Ẩn đánh giá" : "Hiển thị đánh giá"
                          }
                          aria-label={
                            review.visible
                              ? "Ẩn đánh giá"
                              : "Hiển thị đánh giá"
                          }
                          onClick={() => toggleVisibility(review.id)}
                        >
                          {review.visible ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>

                        <button
                          type="button"
                          className="delete"
                          title="Xóa đánh giá"
                          aria-label="Xóa đánh giá"
                          onClick={() => handleDelete(review)}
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
          <div className="reviews-empty">
            <Users size={34} />
            <h3>Không tìm thấy đánh giá</h3>
            <p>Thử thay đổi từ khóa hoặc trạng thái lọc.</p>
          </div>
        )}
      </section>
    </div>
  );
}

export default Reviews;