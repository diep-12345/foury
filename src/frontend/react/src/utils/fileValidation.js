// kiểm tra tệp tải lên có hợp lệ không(có được tải lên web k): kiểm tra loại tệp và kích thước tệp
export function validateFile(file, { types = [], maxSizeMB = 5 } = {}) {
  if (!file) return { valid: false, message: 'Vui lòng chọn tệp.' }
  if (types.length && !types.includes(file.type)) return { valid: false, message: 'Định dạng tệp không được hỗ trợ.' }
  if (file.size > maxSizeMB * 1024 * 1024) return { valid: false, message: `Tệp không được vượt quá ${maxSizeMB} MB.` }
  return { valid: true, message: '' }
}
