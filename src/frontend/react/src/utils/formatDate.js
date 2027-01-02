// định dạng ngày tháng theo múi giờ Việt Nam
export default function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('vi-VN').format(date)
}
