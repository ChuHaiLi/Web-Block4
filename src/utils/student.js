import classes from '../data/classes.json' with { type: 'json' };

// Metadata cấp mã theo khóa; backend lưu cùng danh sách trong runtime JSON.
export function getSequenceCounters(students) {
  return students.reduce((counters, student) => {
    const prefix = student.id.slice(0, 3);
    counters[prefix] = Math.max(counters[prefix] || 0, Number(student.id.slice(3)));
    return counters;
  }, {});
}

// Ký tự điều khiển (tab, xuống dòng, NUL...) không bao giờ hợp lệ trong tên/email; giống Block3.
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f]/u;

// Chính sách email thông dụng (giống isValidEmail của Block3), không cố triển khai toàn bộ RFC.
export function isValidEmail(email) {
  if (email.length > 254 || !/^[\x21-\x7e]+$/.test(email)) return false;
  const parts = email.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64 || !domain || domain.length > 253) return false;
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  return labels.length >= 2 && labels.every((label) =>
    label.length >= 1 && label.length <= 63 && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(label));
}

// Dùng chung ở client và server; backend luôn validate lại với dữ liệu đã lưu.
// Lỗi kèm `field` để form đánh dấu đúng ô (aria-invalid) và đưa focus về ô đó.
export function validateStudentInput(input, students) {
  const fields = ['name', 'email', 'className'];
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      !fields.every((key) => typeof input[key] === 'string') ||
      Object.keys(input).some((key) => !fields.includes(key))) {
    return { status: 400, error: 'Chỉ nhập họ tên, email và lớp dưới dạng chuỗi; MSSV do server cấp.' };
  }
  if (CONTROL_CHARACTERS.test(input.name)) return { field: 'name', error: 'Họ và tên chứa ký tự điều khiển không hợp lệ.' };
  if (CONTROL_CHARACTERS.test(input.email)) return { field: 'email', error: 'Vui lòng nhập email hợp lệ, không chứa ký tự điều khiển.' };
  const name = input.name.trim().normalize('NFC').replace(/\s+/gu, ' ');
  const email = input.email.trim();
  const selectedClass = classes.find((item) => item.code === input.className);
  if (!name || name.length > 100) return { field: 'name', error: 'Họ và tên phải có từ 1 đến 100 ký tự.' };
  if (!isValidEmail(email)) {
    return { field: 'email', error: 'Vui lòng nhập email hợp lệ, ví dụ: sinhvien@example.com.' };
  }
  if (!selectedClass) return { field: 'className', error: 'Vui lòng chọn lớp sinh hoạt.' };
  if (students.some((student) => student.email.toLowerCase() === email.toLowerCase())) {
    return { status: 409, field: 'email', error: 'Email này đã được sử dụng. Vui lòng nhập email khác.' };
  }
  return { values: { name, email, className: selectedClass.code, major: selectedClass.majorCode } };
}

// Hàm thuần: trả hồ sơ mới/lỗi, không mutate danh sách hoặc bộ đếm.
export function createStudent(input, students, issuedCounters = {}) {
  const result = validateStudentInput(input, students);
  if (result.error) return result;
  const selectedClass = classes.find((item) => item.code === result.values.className);
  const prefix = '0' + selectedClass.cohort;
  const maxSequence = students.reduce((maximum, student) =>
    student.id.startsWith(prefix)
      ? Math.max(maximum, Number(student.id.slice(3))) : maximum, issuedCounters[prefix] || 0);
  if (maxSequence >= 99999) return { error: 'Khóa này đã hết phạm vi cấp MSSV.' };
  return { student: { id: prefix + String(maxSequence + 1).padStart(5, '0'), ...result.values } };
}
