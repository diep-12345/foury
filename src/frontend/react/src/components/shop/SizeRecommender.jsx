// Gợi ý size theo chiều cao/cân nặng (POST /api/chat/size-recommendation)
import { useState } from 'react'
import { getSizeRecommendation } from '../../services/chatbotService.js'

export default function SizeRecommender({ productId, onPick }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ height: '', weight: '', preferred_fit: '' })
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setResult(null)
    setLoading(true)

    try {
      const data = await getSizeRecommendation({
        product_id: productId,
        height: form.height,
        weight: form.weight,
        preferred_fit: form.preferred_fit,
      })
      setResult(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="size-recommender">
      <button type="button" className="text-button" onClick={() => setOpen(!open)}>
        {open ? 'Ẩn gợi ý size' : 'Không chắc chọn size nào? Nhận gợi ý'}
      </button>

      {open && (
        <form onSubmit={handleSubmit} className="size-recommender-form">
          <label>
            Chiều cao (cm)
            <input type="number" min="120" max="220" required value={form.height}
              onChange={(e) => update('height', e.target.value)} />
          </label>
          <label>
            Cân nặng (kg)
            <input type="number" min="30" max="160" required value={form.weight}
              onChange={(e) => update('weight', e.target.value)} />
          </label>
          <label>
            Kiểu mặc
            <select value={form.preferred_fit} onChange={(e) => update('preferred_fit', e.target.value)}>
              <option value="">Vừa vặn</option>
              <option value="ôm">Ôm</option>
              <option value="rộng">Rộng</option>
            </select>
          </label>

          <button className="secondary-button" disabled={loading}>
            {loading ? 'Đang tính...' : 'Gợi ý size'}
          </button>
        </form>
      )}

      {error && <p className="form-error">{error}</p>}

      {result && (
        <div className="size-result">
          <p>
            Size gợi ý: <strong>{result.recommended_size}</strong>{' '}
            (độ tin cậy {Math.round(result.confidence * 100)}%)
          </p>
          <p>{result.explanation}</p>
          {onPick && (
            <button type="button" className="text-button"
              onClick={() => onPick(result.recommended_size)}>
              Chọn size {result.recommended_size}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
