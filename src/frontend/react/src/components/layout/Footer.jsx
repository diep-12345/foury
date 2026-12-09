// Chân trang và thông tin thương hiệu Soléa
export default function Footer({ onNavigate }) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <div className="footer-logo">Soléa</div>
          <p>Fashion for a Brighter You.</p>
          <p className="footer-note">Những thiết kế tinh tế, dễ ứng dụng và dành cho phong cách riêng của bạn.</p>
        </div>
        <div>
          <h3>Khám phá</h3>
          <button onClick={() => onNavigate('home')}>Trang chủ</button>
          <button onClick={() => onNavigate('store')}>Cửa hàng</button>
          <button onClick={() => onNavigate('blog')}>Cảm hứng mặc đẹp</button>
        </div>
        <div>
          <h3>Hỗ trợ</h3>
          <a href="mailto:hello@solea.vn">Liên hệ</a>
          <a href="mailto:hello@solea.vn">Chăm sóc khách hàng</a>
          <span>Chính sách mua hàng</span>
        </div>
        <div>
          <h3>Kết nối với Soléa</h3>
          <p className="footer-social"><i className="fa-brands fa-instagram" /><i className="fa-brands fa-facebook-f" /><i className="fa-brands fa-pinterest-p" /></p>
          <p className="footer-note">Theo dõi chúng mình để cập nhật bộ sưu tập mới.</p>
        </div>
      </div>
      <div className="footer-bottom">© {new Date().getFullYear()} Soléa. All rights reserved.</div>
    </footer>
  )
}