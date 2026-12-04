import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cho phép gửi tệp nhỏ qua form (mặc định Next chỉ nhận 1 MB; Vercel giới hạn 4,5 MB mỗi yêu cầu)
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  images: {
    // Logo chính thức lấy từ website trường (th-thcsvietanh.haiphong.edu.vn).
    remotePatterns: [{ protocol: "https", hostname: "admintruong.haiphong.shieldix.app", pathname: "/UploadImages/config/haiphong/**" }],
  },
};

export default nextConfig;
