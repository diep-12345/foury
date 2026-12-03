
import { useState } from 'react'

function Chatbot() {
  const [isOpen, setIsOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Xin chào! Bạn muốn tìm đồ theo style nào hôm nay?',
    },
  ])

  const handleSend = (e) => {
    e.preventDefault()

    if (!message.trim()) return

    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        content: message.trim(),
      },
    ])

    setMessage('')
  }

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="bg-[#bd7887] text-white px-5 py-3 rounded-full shadow-xl hover:bg-[#a96374] transition flex items-center gap-2"
      >
        <i className="fa-solid fa-wand-magic-sparkles text-amber-300" />
        <span className="text-xs font-bold">Chatbot AI</span>
      </button>

      {isOpen && (
        <div className="absolute bottom-16 right-0 w-[320px] h-[390px] bg-white rounded-3xl shadow-2xl border border-[#ead7d0] flex flex-col overflow-hidden">
          <div className="bg-[#bd7887] text-white p-4 flex justify-between items-center">
            <span className="text-sm font-bold">
              <i className="fa-solid fa-robot mr-2" />
              AI Fashion Stylist
            </span>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-white/80 hover:text-white"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>

          <div className="flex-1 p-3 overflow-y-auto space-y-3 text-xs">
            {messages.map((item, index) => (
              <div
                key={index}
                className={`max-w-[85%] p-3 rounded-2xl ${
                  item.role === 'user'
                    ? 'ml-auto bg-[#bd7887] text-white'
                    : 'mr-auto bg-[#f7eeeb] text-[#563b32]'
                }`}
              >
                {item.content}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-[#f0e5e1] flex gap-2"
          >
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Hỏi AI..."
              className="min-w-0 flex-1 bg-[#f7eeeb] px-3 py-2 rounded-xl text-xs outline-none"
            />

            <button
              type="submit"
              className="bg-[#bd7887] text-white px-4 rounded-xl text-xs font-bold"
            >
              Gửi
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

export default Chatbot
