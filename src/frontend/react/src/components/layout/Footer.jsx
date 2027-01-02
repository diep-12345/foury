
import { useEffect, useState } from 'react'
import '../../styles/Footer.css'
import { MapPin, Phone, Mail, Clock3 } from 'lucide-react'
function ContactIcon({ type }) {
    const icons = {
        location: MapPin,
        phone: Phone,
        email: Mail,
        clock: Clock3,
    }

    const Icon = icons[type]

    return (
        <span className="footer-contact-icon">
            <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
        </span>
    )
}

function LetterIcon({ type }) {
    const icons = {
        cart: (
            <path d="M3 4h2l2.2 11h10.9l2-8H6M9 19a1 1 0 1 0 0 .1M17 19a1 1 0 1 0 0 .1" />
        ),
        return: (
            <path d="M4 10V5m0 0h5M4 5l5 5m11 4a8 8 0 0 1-14 5" />
        ),
        heart: (
            <path d="M20 8.5c0 4.5-8 10-8 10S4 13 4 8.5a4 4 0 0 1 8-1.5 4 4 0 0 1 8 1.5Z" />
        ),
    }

    return (
        <span className="letter-content-icon">
            <svg viewBox="0 0 24 24" aria-hidden="true">
                {icons[type]}
            </svg>
        </span>
    )
}

const letters = {
    purchase: {
        eyebrow: 'FOURY SHOPPING GUIDE',
        title: 'Chính sách mua hàng',
        subtitle: 'Một trải nghiệm mua sắm thật nhẹ nhàng',
        sections: [
            {
                icon: 'cart',
                title: 'Hướng dẫn mua hàng',
                content: 'Bạn có thể lựa chọn sản phẩm yêu thích, chọn kích thước, thêm vào giỏ hàng và tiến hành đặt hàng trực tiếp trên website Foury.',
            },
            {
                icon: 'cart',
                title: 'Xác nhận đơn hàng',
                content: 'Sau khi đặt hàng thành công, thông tin đơn hàng sẽ được ghi nhận. Foury sẽ gửi thông báo xác nhận qua thông tin liên hệ bạn đã cung cấp.',
            },
            {
                icon: 'return',
                title: 'Thanh toán',
                content: 'Phương thức thanh toán được hiển thị tại bước thanh toán. Vui lòng kiểm tra thông tin đơn hàng trước khi xác nhận.',
            },
            {
                icon: 'heart',
                title: 'Hỗ trợ khách hàng',
                content: 'Nếu cần hỗ trợ trong quá trình đặt hàng, bạn có thể liên hệ Foury qua email hoặc số điện thoại được cung cấp ở phần Liên hệ.',
            },
        ],
        closing: 'Cảm ơn bạn đã lựa chọn Foury!',
    },

    returns: {
        eyebrow: 'FOURY CUSTOMER CARE',
        title: 'Chính sách đổi trả',
        subtitle: 'Foury luôn mong bạn hài lòng với lựa chọn của mình',
        sections: [
            {
                icon: 'return',
                title: 'Điều kiện đổi trả',
                content: 'Sản phẩm cần còn nguyên trạng, chưa qua sử dụng, còn nhãn mác và các phụ kiện đi kèm. Vui lòng giữ lại thông tin đơn hàng để được hỗ trợ.',
            },
            {
                icon: 'cart',
                title: 'Yêu cầu đổi trả',
                content: 'Bạn có thể gửi yêu cầu đổi trả trong mục đơn hàng của tài khoản hoặc liên hệ bộ phận chăm sóc khách hàng của Foury.',
            },
            {
                icon: 'heart',
                title: 'Quy trình hỗ trợ',
                content: 'Foury sẽ tiếp nhận thông tin, kiểm tra tình trạng sản phẩm và phản hồi hướng xử lý phù hợp sau khi nhận được yêu cầu.',
            },
            {
                icon: 'cart',
                title: 'Lưu ý',
                content: 'Điều kiện, thời hạn và chi phí đổi trả cụ thể sẽ được áp dụng theo quy định của Foury tại thời điểm mua hàng. Vui lòng liên hệ trước khi gửi sản phẩm.',
            },
        ],
        closing: 'Foury luôn sẵn lòng hỗ trợ bạn!',
    },

    thanks: {
        eyebrow: 'A LITTLE NOTE FROM FOURY',
        title: 'Thư cảm ơn',
        subtitle: 'Gửi bạn, người đã chọn Foury',
        sections: [
            {
                icon: 'heart',
                title: 'Cảm ơn bạn',
                content: 'Cảm ơn bạn đã dành thời gian ghé thăm và lựa chọn Foury giữa rất nhiều thương hiệu ngoài kia.',
            },
            {
                icon: 'heart',
                title: 'Mỗi lựa chọn đều đặc biệt',
                content: 'Chúng mình tin rằng thời trang không chỉ là những bộ trang phục, mà còn là cách bạn thể hiện cá tính và câu chuyện của riêng mình.',
            },
            {
                icon: 'heart',
                title: 'Four Seasons, Four Stories',
                content: 'Foury hy vọng mỗi thiết kế sẽ đồng hành cùng bạn qua những khoảnh khắc đẹp, những mùa đáng nhớ và những câu chuyện thật riêng.',
            },
        ],
        closing: 'With love, Foury ✦',
    },
}

function LetterModal({ type, onClose }) {
    const [isOpen, setIsOpen] = useState(false)
    const letter = letters[type]

    useEffect(() => {
        function handleKeyDown(event) {
            if (event.key === 'Escape') {
                onClose()
            }
        }

        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', handleKeyDown)

        return () => {
            document.body.style.overflow = ''
            window.removeEventListener('keydown', handleKeyDown)
        }
    }, [onClose])

    if (!letter) return null

    function openLetter() {
        if (!isOpen) {
            setIsOpen(true)
        }
    }

    return (
        <div
            className="foury-letter-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose()
                }
            }}
        >
            <button
                className="foury-letter-close"
                type="button"
                onClick={onClose}
                aria-label="Đóng thư"
            >
                ×
            </button>

            <div className={`foury-letter-scene ${isOpen ? 'is-open' : ''}`}>
                <div className="foury-letter-paper">
                    <div className="foury-letter-border">
                        <div className="foury-letter-heading">
                            <span className="foury-letter-eyebrow">
                                {letter.eyebrow}
                            </span>

                            <span className="foury-letter-star">✦</span>

                            <h2>{letter.title}</h2>
                            <p>{letter.subtitle}</p>
                        </div>

                        <div className="foury-letter-divider">
                            <span>✦</span>
                        </div>

                        <div className="foury-letter-body">
                            {letter.sections.map((section, index) => (
                                <div
                                    className="foury-letter-section"
                                    key={`${section.title}-${index}`}
                                >
                                    <LetterIcon type={section.icon} />

                                    <div>
                                        <h3>{section.title}</h3>
                                        <p>{section.content}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="foury-letter-closing">
                            <p>{letter.closing}</p>
                            <span>FOURY ✦</span>
                        </div>

                        <button
                            className="foury-letter-done"
                            type="button"
                            onClick={onClose}
                        >
                            Đã hiểu
                        </button>
                    </div>
                </div>

                <button
                    className="foury-envelope"
                    type="button"
                    onClick={openLetter}
                    disabled={isOpen}
                    aria-label="Nhấn để mở thư Foury"
                >
                    <span className="foury-envelope-back" />
                    <span className="foury-envelope-flap" />
                    <span className="foury-envelope-front" />

                    <span className="foury-envelope-seal">
                        ✦
                    </span>

                    {!isOpen && (
                        <span className="foury-envelope-hint">
                            Nhấn để mở thư
                        </span>
                    )}
                </button>
            </div>
        </div>
    )
}

export default function Footer({ onNavigate }) {
    const [activeLetter, setActiveLetter] = useState(null)

    const policies = [
        { label: 'Chính sách mua hàng ->', type: 'purchase' },
        { label: 'Chính sách đổi trả ->', type: 'returns' },
        { label: 'Thư cảm ơn ->', type: 'thanks' },
    ]

    return (
        <>
            <footer className="site-footer">
                <div className="footer-inner">
                    <div className="footer-brand">
                        <div className="footer-logo">
                            Foury<span>✦</span>
                        </div>

                        <p className="footer-tagline">
                            Four Seasons, Four Stories.
                        </p>

                        <div className="footer-short-line" />

                        <p className="footer-note">
                            Những thiết kế tinh tế, dễ ứng dụng và dành cho
                            phong cách riêng của bạn.
                        </p>
                    </div>

                    <div className="footer-column footer-policies">
                        <h3>Chính sách &amp; Thông tin</h3>

                        {policies.map((item) => (
                            <button
                                key={item.type}
                                type="button"
                                onClick={() => setActiveLetter(item.type)}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    <div className="footer-column footer-contact">
                        <h3>Liên hệ</h3>

                        <div className="footer-contact-item">
                            <ContactIcon type="location" />
                            <span>Địa chỉ: 334 Nguyễn Trãi</span>
                        </div>

                        <div className="footer-contact-item">
                            <ContactIcon type="phone" />
                            <span>Hotline: 0338971918</span>
                        </div>

                        <div className="footer-contact-item">
                            <ContactIcon type="email" />
                            <a href="mailto:foury0401@gmail.com">
                                foury0401@<wbr />gmail.com
                            </a>
                        </div>

                        <div className="footer-contact-item">
                            <ContactIcon type="clock" />
                            <span>Thứ 2 – Thứ 6: 09:00 – 21:00</span>
                        </div>
                    </div>

                    <div className="footer-column footer-connect">
                        <h3>Kết nối với Foury</h3>

                        <div className="footer-social">
                            <a
                                href="https://www.instagram.com/_._iamph/"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Instagram"
                            >
                                <i className="fa-brands fa-instagram" />
                            </a>

                            <a
                                href="https://www.facebook.com/share/1GW2Rf7HUU/"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Facebook"
                            >
                                <i className="fa-brands fa-facebook-f" />
                            </a>

                            <a
                                href="https://www.threads.com/@_._iamph"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Threads"
                            >
                                <i className="fa-brands fa-threads" />
                            </a>
                        </div>

                        <div className="footer-short-line" />

                        <p className="footer-note">
                            Theo dõi chúng mình để cập nhật bộ sưu tập mới
                            và những ưu đãi đặc biệt.
                        </p>
                    </div>
                </div>

                <div className="footer-bottom">
                    <span />
                    <i>✦</i>
                    <p>
                        © {new Date().getFullYear()} FOURY. ALL RIGHTS RESERVED.
                    </p>
                    <i>✦</i>
                    <span />
                </div>
            </footer>

            {activeLetter && (
                <LetterModal
                    type={activeLetter}
                    onClose={() => setActiveLetter(null)}
                />
            )}
        </>
    )
}
