// Thành phần BlogCard sẽ được tách từ giao diện hiện tại khi có nghiệp vụ tương ứng.

export default function BlogCard({ blog, onClick }) {
  const title = blog.title || 'Bài viết chưa có tiêu đề'
  const author = blog.author?.full_name || blog.author?.username || blog.author_name || 'Thành viên Soléa'
  const image = blog.cover_image_url || '/images/banners/inspiration-soft.svg'
  const likes = blog.like_count ?? 0
  const views = blog.view_count ?? 0

  return (
    <article className="blog-card">
      <img
        src={image}
        alt={title}
        onError={(e) => {
          e.currentTarget.src = '/images/banners/inspiration-soft.svg'
        }}
      />

      <div className="blog-card-content">
        <span className="section-eyebrow">THE SOLÉA JOURNAL</span>

        <h2>{title}</h2>

        <p>{String(blog.content || '').slice(0, 140)}...</p>

        <div className="blog-card-meta">
          <span>{author}</span>
          <span>{likes} lượt thích</span>
          <span>{views} lượt xem</span>
        </div>

        <button className="text-link" onClick={onClick}>
          Đọc thêm <i className="fa-solid fa-arrow-right" />
        </button>
      </div>
    </article>
  )
}
