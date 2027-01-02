/** Học sinh không cần email: đăng nhập bằng mã học sinh, hệ thống tự ghép thành địa chỉ trong tên miền của trường (không nhận thư). */
export const STUDENT_EMAIL_DOMAIN = "hocsinh.vietanhhp.edu.vn";

export const studentEmail = (code: string) => `${code.trim().toLowerCase()}@${STUDENT_EMAIL_DOMAIN}`;

/** Mã học sinh dùng làm tên đăng nhập được hay không */
export const validLoginCode = (code: string) => /^[a-z0-9][a-z0-9._-]{2,39}$/i.test(code.trim());

/** Ô đăng nhập: có @ thì là email cán bộ, không có thì là mã học sinh */
export const loginEmail = (input: string) => (input.includes("@") ? input.trim() : validLoginCode(input) ? studentEmail(input) : "");
