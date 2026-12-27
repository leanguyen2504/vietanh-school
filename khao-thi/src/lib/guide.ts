/**
 * Nội dung trang Hướng dẫn sử dụng (/huong-dan). Đổi tính năng hay tên nút ở trang nào thì sửa mục tương ứng ở đây.
 * `id` trùng đường dẫn của trang thì nút kính lúp trên trang đó mở đúng mục. Trong steps và tips, **chữ** thành chữ đậm.
 * `level`: ai thấy mục này (bỏ trống = mọi người); `keys`: từ khóa tìm thêm.
 */
export type GuideTopic = {
  id: string; group: string; title: string; intro: string; href?: string;
  steps: string[]; tips?: string[]; keys?: string; level?: "owner" | "manage" | "grade";
};

export const GUIDE_GROUPS: [key: string, title: string][] = [
  ["bat-dau", "Bắt đầu"],
  ["to-chuc", "Chuẩn bị đề và tổ chức thi"],
  ["ket-qua", "Chấm bài và xem kết quả"],
  ["quan-tri", "Quản trị"],
];

export const GUIDE: GuideTopic[] = [
  {
    id: "lam-quen", group: "bat-dau", title: "Làm quen với trang Khảo thí", intro: "Trình tự công việc của một năm học.", href: "/",
    steps: [
      "Dùng **chung tài khoản** với Cổng quản trị. Chọn **năm học** ở đầu trang trước khi làm việc.",
      "Trình tự chung: **Chương trình và KPI** → **Kho đề** → **Kỳ thi** → chấm bài → **Kết quả học sinh**.",
      "Trang **Tổng quan** cho biết mức nắm kiến thức theo môn và lớp.",
      "Bấm **hình kính lúp có dấu hỏi** ở đầu trang để mở hướng dẫn của trang đang xem.",
    ],
    tips: ["Quên mật khẩu thì lấy lại ở trang đăng nhập của Cổng quản trị.", "Năm học ghi **chỉ đọc** thì xem được nhưng không sửa được."],
    keys: "dang nhap mat khau menu nam hoc quy trinh",
  },
  {
    id: "thi-sinh", group: "bat-dau", title: "Hướng dẫn thí sinh vào phòng thi", intro: "Thí sinh chỉ cần mã trên phiếu dự thi, không cần tài khoản.", href: "/thi",
    steps: [
      "Mở trang **Phòng thi**, nhập **mã dự thi** trên phiếu rồi bấm **Tiếp tục**.",
      "Kiểm tra đúng tên mình rồi bấm **Bắt đầu làm bài**. Sai tên thì báo giám thị, không bấm bắt đầu.",
      "Làm bài. Bài được lưu tự động, góc màn hình ghi **đã lưu**.",
      "Bấm **Nộp bài** khi xong. Hết giờ hệ thống tự nộp.",
    ],
    tips: ["Mất mạng giữa giờ: giữ nguyên trang, hệ thống tự lưu lại khi có mạng.", "Lỡ đóng trang: mở lại, nhập đúng mã cũ rồi bấm **Làm tiếp bài**."],
    keys: "hoc sinh ma du thi lam bai nop bai mat mang",
  },
  {
    id: "chuong-trinh", group: "to-chuc", title: "Tạo chương trình và KPI cho năm học", intro: "Làm một lần đầu năm, trước khi soạn đề.", href: "/chuong-trinh", level: "manage",
    steps: [
      "Mở **Chương trình và KPI**, chọn bộ môn học chuẩn hoặc **Chép từ năm học** trước, rồi bấm **Tạo cho năm**.",
      "Đặt ba mức chung: mức đáp ứng của một học sinh, tỉ lệ học sinh đáp ứng, mức trung bình lớp. Bấm **Lưu**.",
      "Bấm vào từng môn để sửa **yêu cầu cần đạt**, trọng số, và KPI riêng nếu cần.",
      "Kiểm tra xong thì bấm **Duyệt KPI**. Kết luận đạt hay chưa đạt chỉ có giá trị sau khi duyệt.",
    ],
    keys: "mon hoc yeu cau can dat trong so gdpt",
  },
  {
    id: "de", group: "to-chuc", title: "Soạn đề", intro: "Dán đề từ Word, hệ thống tự tách câu.", href: "/de", level: "manage",
    steps: [
      "Mở **Kho đề**, bấm **Soạn đề mới**, điền tên đề, môn và khối, thời gian rồi bấm **Tạo đề và nhập câu hỏi**.",
      "Dán nội dung đề vào khung **Dán đề từ Word**. Bấm **Cách viết để hệ thống hiểu** để xem mẫu.",
      "Bấm **Thêm câu hỏi vào đề**, sau đó kiểm tra từng câu: đáp án, điểm, yêu cầu cần đạt.",
      "Xong thì bấm **Chuyển sang sẵn sàng**. Chỉ đề sẵn sàng mới tổ chức thi được.",
    ],
    tips: [
      "Câu không ghi đáp án được hiểu là câu tự luận.",
      "Đề mẫu chỉ để tham khảo: bấm **Nhân bản** rồi sửa trên bản sao.",
      "Đề đã có bài làm thì khóa nội dung. Sai đáp án vẫn sửa được, sau đó bấm **Chấm lại**.",
    ],
    keys: "cau hoi trac nghiem tu luan dap an word nhan ban",
  },
  {
    id: "xem-de", group: "to-chuc", title: "Tìm và xem đề", intro: "Lọc theo môn, khối, loại đề.", href: "/de",
    steps: ["Mở **Kho đề**, chọn môn, khối hoặc loại đề để lọc.", "Bấm vào tên đề để xem câu hỏi và đáp án."],
    tips: ["Đề và đáp án là tài liệu mật, không gửi ra ngoài."],
    keys: "kho de loc",
  },
  {
    id: "ky-thi", group: "to-chuc", title: "Tổ chức một kỳ thi", intro: "Tạo kỳ thi, phát mã, in phiếu, mở và đóng.", href: "/ky-thi", level: "manage",
    steps: [
      "Mở **Kỳ thi**, bấm **Tạo kỳ thi**, chọn đề, giờ mở, giờ đóng, thi chính thức hay thi thử.",
      "Mở kỳ thi vừa tạo, ở khung **Phát phiếu dự thi** chọn lớp rồi bấm **Phát phiếu**. Mỗi em có một mã riêng.",
      "Bấm **In phiếu dự thi** để in và phát cho học sinh.",
      "Bấm **Mở kỳ thi**. Học sinh vào làm được trong khoảng giờ đã đặt.",
      "Hết giờ thì bấm **Đóng kỳ thi**. Bài đang làm dở được nộp với phần đã lưu.",
    ],
    tips: ["Phòng thi trên máy phải đang mở thì học sinh mới vào được. Quản trị khảo thí bật ở trang **Phân quyền và phòng thi**.", "Thi trên giấy thì bấm **Nhập bài giấy** ở dòng của từng em để nhập điểm."],
    keys: "phieu ma du thi in lich thi giay",
  },
  {
    id: "cham", group: "ket-qua", title: "Chấm bài", intro: "Trắc nghiệm chấm tự động, tự luận do thầy cô chấm.", href: "/ky-thi", level: "grade",
    steps: ["Mở **Kỳ thi**, chọn kỳ thi có số ở cột **Chờ chấm**.", "Ở dòng của học sinh, bấm **Chấm**.", "Nhập điểm từng câu tự luận, viết nhận xét nếu cần rồi bấm **Lưu điểm**."],
    tips: ["Mỗi câu có đáp án và hướng dẫn chấm ngay bên cạnh."],
    keys: "cham diem tu luan nhan xet",
  },
  {
    id: "ket-qua", group: "ket-qua", title: "Xem kết quả học sinh", intro: "Em nào đáp ứng chương trình, hổng ở phần nào.", href: "/ket-qua",
    steps: ["Mở **Kết quả học sinh**, chọn lớp và môn.", "Dấu **✓** là đáp ứng, dấu **!** là chưa đáp ứng, dấu gạch là chưa có bài chính thức.", "Bấm vào tên học sinh để xem từng phần kiến thức và các bài đã làm."],
    tips: ["Chỉ bài thi chính thức mới nhất được tính. Bài thi thử không tính."],
    keys: "diem muc nam kien thuc tien bo",
  },
  {
    id: "giao-vien", group: "ket-qua", title: "Xem chất lượng giảng dạy", intro: "Kết quả theo giáo viên, môn và lớp.", href: "/giao-vien",
    steps: ["Mở **Chất lượng giảng dạy** để xem trung bình, tỉ lệ đáp ứng và mức tiến bộ.", "Xem cột **Tiến bộ** cùng với điểm trung bình, vì đầu vào các lớp khác nhau."],
    tips: ["Lớp chưa đủ 80% học sinh có bài thì chưa kết luận.", "Thiếu lớp của giáo viên: phân công lớp và môn ở Cổng quản trị, mục Lớp học.", "Đây là một nguồn tham khảo, không thay cho dự giờ và đánh giá theo chuẩn nghề nghiệp."],
    keys: "kpi gv day",
  },
  {
    id: "cau-hinh", group: "quan-tri", title: "Cấp quyền và mở phòng thi", intro: "Dành cho quản trị khảo thí.", href: "/cau-hinh", level: "owner",
    steps: ["Mở **Phân quyền và phòng thi**.", "Cấp quyền: nhập email tài khoản Cổng quản trị, chọn quyền rồi bấm **Cấp quyền**.", "Trước buổi thi trên máy, bấm **Mở phòng thi**. Thi xong thì bấm **Đóng phòng thi**."],
    tips: ["Người được cấp quyền xem được đề, đáp án và kết quả. Chỉ cấp cho người cần dùng.", "Đóng phòng thi khi còn người đang làm thì bài của họ không lưu tiếp được."],
    keys: "phan quyen nguoi cham chi xem dong mo",
  },
];

export const guideFor = (p: { role: string; canManage: boolean; canGrade: boolean }) =>
  GUIDE.filter((t) => !t.level || (t.level === "owner" ? p.role === "owner" : t.level === "manage" ? p.canManage : p.canGrade));

/** Bỏ dấu tiếng Việt để tìm không cần gõ dấu. */
export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

/** Mọi từ người dùng gõ đều phải có trong mục (không phân biệt dấu, hoa thường). */
export function searchGuide<T extends GuideTopic>(topics: T[], q: string): T[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return topics;
  return topics.filter((t) => {
    const hay = fold([t.title, t.intro, t.keys ?? "", ...t.steps, ...(t.tips ?? [])].join(" ").replace(/\*\*/g, ""));
    return words.every((w) => hay.includes(w));
  });
}
