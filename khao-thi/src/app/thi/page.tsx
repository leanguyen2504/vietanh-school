import type { Metadata } from "next";
import { ExamRoom } from "./room";
export const metadata: Metadata = { title: "Phòng thi — Trường TH & THCS Việt-Anh", robots: { index: false, follow: false } };
export default function RoomPage() { return <ExamRoom />; }
