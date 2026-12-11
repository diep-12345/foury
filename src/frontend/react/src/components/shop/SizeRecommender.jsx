import { useState } from 'react'
import { getSizeRecommendation } from '../../services/chatbotService.js'

export default function SizeRecommender({ productId }) {
    const [form, setForm] = useState({ height: '', weight: '', body_shape: '', preferred_fit: '' })
    const [result, setResult] = useState(null)
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    async function submit(e) {
        e.preventDefault(); setBusy(true); setError(''); setResult(null)
        try { setResult(await getSizeRecommendation({ ...form, product_id: productId })) }
        catch (err) { setError(err.message) }
        finally { setBusy(false) }
    }
    return <details className="size-recommender"><summary>Gợi ý kích thước bằng AI</summary><form onSubmit={submit}>
        <label>Chiều cao (cm)<input type="number" min="101" max="230" required value={form.height} onChange={e => setForm({ ...form, height: e.target.value })} /></label>
        <label>Cân nặng (kg)<input type="number" min="26" max="250" required value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} /></label>
        <label>Dáng người<input value={form.body_shape} onChange={e => setForm({ ...form, body_shape: e.target.value })} /></label>
        <label>Kiểu mặc mong muốn<input value={form.preferred_fit} onChange={e => setForm({ ...form, preferred_fit: e.target.value })} /></label>
        <button className="secondary-button" disabled={busy}>{busy ? 'Đang phân tích...' : 'Tư vấn kích thước'}</button>
    </form>{error && <p className="form-error">{error}</p>}{result && <p className="form-success">Kích thước đề xuất: <b>{result.recommended_size}</b>. {result.explanation}</p>}</details>
}
