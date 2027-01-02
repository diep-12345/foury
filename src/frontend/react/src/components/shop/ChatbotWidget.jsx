
import { useEffect, useRef, useState } from 'react'
import useChatbot from '../../hooks/useChatbot.js'

const FACEBOOK_URL = 'https://www.facebook.com/share/1GW2Rf7HUU/'

export default function ChatbotWidget() {
    const [isOpen, setIsOpen] = useState(false)
    const [isMenuOpen, setIsMenuOpen] = useState(false)

    const {
        messages,
        input,
        setInput,
        loading,
        initializing,
        error,
        setError,
        sendMessage,
        startNewConversation,
    } = useChatbot(isOpen)

    const messagesEndRef = useRef(null)
    const inputRef = useRef(null)

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, loading])

    useEffect(() => {
        if (isOpen) inputRef.current?.focus()
    }, [isOpen])

    function openAIChat() {
        setIsMenuOpen(false)
        setIsOpen(true)
    }

    function toggleMenu() {
        if (isOpen) {
            setIsOpen(false)
            setIsMenuOpen(false)
            return
        }

        setIsMenuOpen((previous) => !previous)
    }

    return (
        <div className="foury-chatbot">
            {isOpen && (
                <div className="foury-chat-window">
                    <div className="foury-chat-header">
                        <div className="foury-chat-heading">
                            <div className="foury-chat-avatar">F</div>
                            <div>
                                <strong>Foury Assistant</strong>
                                <span>Trợ lý tư vấn thời trang</span>
                            </div>
                        </div>

                        <div className="foury-chat-actions">
                            <button
                                type="button"
                                onClick={startNewConversation}
                                title="Cuộc trò chuyện mới"
                                aria-label="Cuộc trò chuyện mới"
                            >
                                ↻
                            </button>

                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                title="Đóng Chatbot"
                                aria-label="Đóng Chatbot"
                            >
                                ×
                            </button>
                        </div>
                    </div>

                    <div className="foury-chat-messages">
                        {messages.map((item) => (
                            <div
                                key={item.id}
                                className={`foury-chat-message ${item.role === 'user' ? 'foury-chat-message-user' : 'foury-chat-message-bot'}`}
                            >
                                <div className="foury-chat-bubble">{item.content}</div>
                            </div>
                        ))}

                        {initializing && (
                            <div className="foury-chat-status">
                                Đang tải cuộc trò chuyện...
                            </div>
                        )}

                        {loading && (
                            <div className="foury-chat-message foury-chat-message-bot">
                                <div className="foury-chat-bubble foury-chat-typing">
                                    Chatbot đang trả lời...
                                </div>
                            </div>
                        )}

                        {error && (
                            <div className="foury-chat-error">
                                {error}
                                <button
                                    type="button"
                                    onClick={() => setError('')}
                                    aria-label="Đóng thông báo lỗi"
                                >
                                    ×
                                </button>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    <form className="foury-chat-input" onSubmit={sendMessage}>
                        <input
                            ref={inputRef}
                            type="text"
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            placeholder="Nhập câu hỏi của bạn..."
                            disabled={loading || initializing}
                        />

                        <button
                            type="submit"
                            disabled={!input.trim() || loading || initializing}
                        >
                            Gửi
                        </button>
                    </form>
                </div>
            )}

            {isMenuOpen && !isOpen && (
                <div className="foury-contact-menu">
                    <button
                        type="button"
                        className="foury-contact-option"
                        onClick={openAIChat}
                    >
                        <span className="foury-contact-icon foury-ai-icon">✦</span>
                        <span>Chat với AI</span>
                        <span className="foury-contact-arrow">↗</span>
                    </button>

                    <a
                        className="foury-contact-option"
                        href={FACEBOOK_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setIsMenuOpen(false)}
                    >
                        <span className="foury-contact-icon foury-facebook-icon">f</span>
                        <span>Liên hệ Facebook</span>
                        <span className="foury-contact-arrow">↗</span>
                    </a>
                </div>
            )}

            <button
                type="button"
                className={`foury-chat-toggle ${isMenuOpen || isOpen ? 'is-active' : ''}`}
                onClick={toggleMenu}
                aria-label={isOpen ? 'Đóng Chatbot' : isMenuOpen ? 'Đóng menu hỗ trợ' : 'Mở menu hỗ trợ'}
                aria-expanded={isMenuOpen || isOpen}
            >
                {isMenuOpen || isOpen ? (
                    <span className="foury-chat-toggle-close">×</span>
                ) : (
                    <img
                        src="/images/foury-support-icon.png"
                        alt="Foury Support"
                        className="foury-chat-toggle-image"
                    />
                )}
            </button>
        </div>
    )
}
