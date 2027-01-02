/** Học sinh không cần email: đăng nhập bằng mã học sinh, hệ thống tự ghép thành địa chỉ trong tên miền của trường (không nhận thư). */
export const STUDENT_EMAIL_DOMAIN = "hocsinh.vietanhhp.edu.vn";
/** Cán bộ cũng vậy: đăng nhập bằng mã cán bộ (NV-004 hoặc nv004). */
export const STAFF_EMAIL_DOMAIN = "canbo.vietanhhp.edu.vn";

export const studentEmail = (code: string) => `${code.trim().toLowerCase()}@${STUDENT_EMAIL_DOMAIN}`;

/** Mã học sinh dùng làm tên đăng nhập được hay không */
export const validLoginCode = (code: string) => /^[a-z0-9][a-z0-9._-]{2,39}$/i.test(code.trim());

/** Tên đăng nhập của cán bộ từ mã nhân sự: NV-004 → nv004. Mã khác dạng này thì trả về chuỗi rỗng.
 * Edge Function cap-tai-khoan giữ bản sao của quy tắc này (tests/staff-accounts.test.ts kiểm tra hai bên khớp nhau). */
export const staffLogin = (code: string) => {
  const m = /^nv[-_. ]?(\d{1,6})$/i.exec(code.trim());
  return m ? `nv${m[1]}` : "";
};

/** Địa chỉ do hệ thống tự ghép, không có hộp thư nào nhận */
export const isInternalAddress = (email: string) => [STUDENT_EMAIL_DOMAIN, STAFF_EMAIL_DOMAIN].some((d) => email.trim().toLowerCase().endsWith(`@${d}`));

/** Cán bộ đang đăng nhập bằng mã, chưa gắn email của mình */
export const usesStaffCode = (email: string | null | undefined) => !!email?.toLowerCase().endsWith(`@${STAFF_EMAIL_DOMAIN}`);

/** Ô đăng nhập: có @ thì là email, dạng NV-004 là mã cán bộ, còn lại là mã học sinh */
export const loginEmail = (input: string) => {
  if (input.includes("@")) return input.trim();
  const staff = staffLogin(input);
  if (staff) return `${staff}@${STAFF_EMAIL_DOMAIN}`;
  return validLoginCode(input) ? studentEmail(input) : "";
};
