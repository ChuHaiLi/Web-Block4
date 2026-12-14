async function requestJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000) });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error('Không kết nối được backend hoặc request quá thời gian chờ. Vui lòng thử lại.');
  }
  // Our API always answers JSON. A non-JSON body (HTML 502 from a proxy, empty 500 from the
  // Vite dev proxy when the backend is not running) must not surface as a JSON parse error.
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : null;
  if (!response.ok) {
    if (data?.error) throw Object.assign(new Error(data.error), { field: data.field });
    if (!isJson && response.status >= 500) {
      throw new Error(`Không nhận được phản hồi hợp lệ từ backend (HTTP ${response.status}). Kiểm tra backend đã chạy chưa rồi thử lại.`);
    }
    throw new Error(`Không thể xử lý yêu cầu (HTTP ${response.status}). Vui lòng thử lại.`);
  }
  if (data === null) throw new Error('Phản hồi từ backend không đúng định dạng. Vui lòng thử lại.');
  return data;
}

export const loadStudents = (signal) => requestJson('/api/students', { signal });
export const saveStudent = (values) => requestJson('/api/students', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values),
});
export const removeStudent = (id) => requestJson('/api/students/' + encodeURIComponent(id), { method: 'DELETE' });
